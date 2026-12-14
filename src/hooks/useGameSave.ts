import { useCallback, useEffect, useRef, useState } from 'react';
import {
  STORAGE_KEY,
  loadGameState,
  reconcileVipOffer,
  saveGameState,
  type SaveResult,
} from '../engine/economy';
import type { GameState } from '../types';

type Update = GameState | ((current: GameState) => GameState);

const LEASE_KEY = 'emerald_tcg_shop_sim_v1_lease';
const SYNC_CHANNEL = 'emerald_tcg_shop_sim_v1_sync';
const LEASE_TTL_MS = 6000;
const HEARTBEAT_MS = 2000;

interface LeaseRecord {
  tabId: string;
  heartbeatAt: number;
}

function readLease(): LeaseRecord | null {
  try {
    const raw = localStorage.getItem(LEASE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.tabId === 'string' &&
      typeof parsed.heartbeatAt === 'number'
    ) {
      return parsed as LeaseRecord;
    }
    return null;
  } catch {
    return null;
  }
}

function writeLease(tabId: string): void {
  try {
    localStorage.setItem(LEASE_KEY, JSON.stringify({ tabId, heartbeatAt: Date.now() }));
  } catch {
    // Ignore storage quota errors for lease metadata
  }
}

function releaseLease(tabId: string): void {
  try {
    const current = readLease();
    if (current?.tabId === tabId) {
      localStorage.removeItem(LEASE_KEY);
    }
  } catch {
    // Ignore
  }
}

function isHeldByOther(tabId: string): boolean {
  const lease = readLease();
  if (!lease || lease.tabId === tabId) return false;
  return Date.now() - lease.heartbeatAt < LEASE_TTL_MS;
}

export function useGameSave(initial: GameState, initialRevision = 0) {
  const tabIdRef = useRef(
    `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [state, render] = useState(initial);
  const [saveFailed, setSaveFailed] = useState(false);
  const [readOnly, setReadOnly] = useState(() => isHeldByOther(tabIdRef.current));
  const [conflictNotice, setConflictNotice] = useState<string | null>(() =>
    isHeldByOther(tabIdRef.current)
      ? '检测到另一个标签页正在运行本存档，当前页为只读模式以防止覆盖进度。'
      : null
  );

  const latest = useRef(initial);
  const revisionRef = useRef(initialRevision);
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const timer = useRef<number | undefined>(undefined);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const enterReadOnly = useCallback((reason: string) => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    readOnlyRef.current = true;
    setReadOnly(true);
    setConflictNotice(reason);
  }, []);

  const broadcast = useCallback((type: 'saved' | 'takeover', revision?: number) => {
    try {
      channelRef.current?.postMessage({
        type,
        tabId: tabIdRef.current,
        revision,
      });
    } catch {
      // Ignore closed channel errors
    }
  }, []);

  const flush = useCallback((): SaveResult => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    if (readOnlyRef.current) {
      return {
        ok: false,
        conflict: true,
        error: '当前标签页为只读模式，请先重新加载最新进度后再操作',
      };
    }
    const res = saveGameState(latest.current, {
      expectedRevision: revisionRef.current,
      writerId: tabIdRef.current,
    });
    if (res.conflict) {
      enterReadOnly('检测到其他标签页已更新存档，已阻止旧快照覆盖，请重新加载最新进度。');
      return res;
    }
    if (res.ok) {
      if (typeof res.revision === 'number') revisionRef.current = res.revision;
      setSaveFailed(false);
      writeLease(tabIdRef.current);
      broadcast('saved', revisionRef.current);
    } else {
      setSaveFailed(true);
    }
    return res;
  }, [broadcast, enterReadOnly]);

  // Single-writer lease heartbeat + cross-tab sync listeners
  useEffect(() => {
    const tabId = tabIdRef.current;

    if (!readOnlyRef.current) {
      writeLease(tabId);
    }

    const heartbeat = window.setInterval(() => {
      if (readOnlyRef.current) return;
      if (isHeldByOther(tabId)) {
        enterReadOnly('另一标签页已接管存档写入权限，当前页已切换为只读模式。');
        return;
      }
      writeLease(tabId);
    }, HEARTBEAT_MS);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(SYNC_CHANNEL);
        channelRef.current = channel;
        channel.onmessage = (event) => {
          const msg = event.data;
          if (!msg || typeof msg !== 'object' || msg.tabId === tabId) return;
          if (msg.type === 'takeover') {
            enterReadOnly('另一标签页已接管写入权限，当前页已切换为只读模式。');
          } else if (msg.type === 'saved') {
            enterReadOnly('检测到另一标签页写入了新进度，请重新加载最新存档后再继续。');
          }
        };
      } catch {
        channel = null;
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        enterReadOnly('检测到其他标签页已更新存档，当前页已切换为只读模式。');
      } else if (e.key === LEASE_KEY && e.newValue) {
        try {
          const nextLease = JSON.parse(e.newValue) as LeaseRecord;
          if (nextLease.tabId && nextLease.tabId !== tabId) {
            enterReadOnly('另一标签页已接管写入权限，当前页已切换为只读模式。');
          }
        } catch {
          // Ignore malformed lease
        }
      }
    };

    const onPageHide = () => {
      if (!readOnlyRef.current && timer.current !== undefined) {
        flush();
      }
      releaseLease(tabId);
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);

    return () => {
      window.clearInterval(heartbeat);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      channel?.close();
      channelRef.current = null;
      if (!readOnlyRef.current && timer.current !== undefined) {
        flush();
      }
      releaseLease(tabId);
    };
  }, [enterReadOnly, flush]);

  // Commit from the rendered snapshot at most once. Refuses mutation when read-only or stale.
  const setState = useCallback(
    (update: Update, mode: 'transaction' | 'price' = 'transaction') => {
      if (readOnlyRef.current) return false;
      if (latest.current !== state) return false;
      const next = typeof update === 'function' ? update(state) : update;
      if (next === state) return false;
      const reconciled = reconcileVipOffer(next);

      if (mode === 'price') {
        latest.current = reconciled;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          flush();
        }, 180);
        render(reconciled);
        return true;
      }

      window.clearTimeout(timer.current);
      timer.current = undefined;
      const res = saveGameState(reconciled, {
        expectedRevision: revisionRef.current,
        writerId: tabIdRef.current,
      });
      if (res.conflict) {
        enterReadOnly('检测到其他标签页已更新存档，已阻止旧快照覆盖，请重新加载最新进度。');
        return false;
      }
      latest.current = reconciled;
      if (res.ok) {
        if (typeof res.revision === 'number') revisionRef.current = res.revision;
        setSaveFailed(false);
        writeLease(tabIdRef.current);
        broadcast('saved', revisionRef.current);
      } else {
        setSaveFailed(true);
      }
      render(reconciled);
      return true;
    },
    [state, flush, enterReadOnly, broadcast]
  );

  // Strict persistence-first commit for save imports & explicit resets:
  // Never updates in-memory state or reports success unless storage write & verification succeed.
  const commitImportedState = useCallback(
    (nextState: GameState): SaveResult => {
      if (readOnlyRef.current) {
        return {
          ok: false,
          conflict: true,
          error: '当前标签页为只读模式，请先接管最新进度再导入存档',
        };
      }
      window.clearTimeout(timer.current);
      timer.current = undefined;
      const reconciled = reconcileVipOffer(nextState);
      const res = saveGameState(reconciled, {
        expectedRevision: revisionRef.current,
        writerId: tabIdRef.current,
      });
      if (res.conflict) {
        enterReadOnly('检测到其他标签页已更新存档，导入未写入，请先重新加载最新进度。');
        return res;
      }
      if (!res.ok) {
        // Keep current persisted state untouched in both storage and memory
        return res;
      }
      if (typeof res.revision === 'number') revisionRef.current = res.revision;
      latest.current = reconciled;
      setSaveFailed(false);
      writeLease(tabIdRef.current);
      broadcast('saved', revisionRef.current);
      render(reconciled);
      return res;
    },
    [broadcast, enterReadOnly]
  );

  const reloadAndTakeOver = useCallback((): { ok: true; state: GameState } | { ok: false; error: string } => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const loaded = loadGameState();
    if (!loaded.ok) {
      return { ok: false, error: loaded.error };
    }
    revisionRef.current = loaded.revision;
    latest.current = loaded.state;
    readOnlyRef.current = false;
    setReadOnly(false);
    setConflictNotice(null);
    setSaveFailed(false);
    writeLease(tabIdRef.current);
    broadcast('takeover', loaded.revision);
    render(loaded.state);
    return { ok: true, state: loaded.state };
  }, [broadcast]);

  return {
    state,
    setState,
    commitImportedState,
    saveFailed,
    readOnly,
    conflictNotice,
    reloadAndTakeOver,
    retrySave: flush,
  };
}
