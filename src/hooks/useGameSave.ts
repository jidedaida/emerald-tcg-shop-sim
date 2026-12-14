import { useCallback, useEffect, useRef, useState } from 'react';
import { reconcileVipOffer, saveGameState } from '../engine/economy';
import type { GameState } from '../types';

type Update = GameState | ((current: GameState) => GameState);

export function useGameSave(initial: GameState) {
  const [state, render] = useState(initial);
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef(initial);
  const timer = useRef<number | undefined>(undefined);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setSaveFailed(!saveGameState(latest.current).ok);
  }, []);

  useEffect(() => {
    const flushPrice = () => {
      if (timer.current !== undefined) flush();
    };
    window.addEventListener('pagehide', flushPrice);
    return () => {
      window.removeEventListener('pagehide', flushPrice);
      flushPrice();
    };
  }, [flush]);

  // Commit from the rendered snapshot at most once. A second event with a stale
  // price, card, or opening session must not mutate the next snapshot.
  const setState = useCallback((update: Update, mode: 'transaction' | 'price' = 'transaction') => {
    if (latest.current !== state) return false;
    const next = typeof update === 'function' ? update(state) : update;
    if (next === state) return false;
    latest.current = reconcileVipOffer(next);
    if (mode === 'price') {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, 180);
    } else {
      flush();
    }
    render(latest.current);
    return true;
  }, [state, flush]);

  return { state, setState, saveFailed, retrySave: flush };
}
