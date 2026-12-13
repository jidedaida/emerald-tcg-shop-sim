import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Eye,
  Info,
  Keyboard,
  Monitor,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ColorblindMode, SafeZoneLevel, UiScale, UiSettings } from '../hooks/useUiSettings';
import type { InputPrompts } from '../hooks/useGameInput';
import { packSfx } from '../utils/sfx';

export type NoticeTone = 'info' | 'success' | 'warning' | 'critical';

export interface NoticeItem {
  id: number;
  message: string;
  tone: NoticeTone;
  timestamp: string;
  count?: number;
}

const TONE_META: Record<
  NoticeTone,
  { shape: string; label: string; border: string; bg: string; text: string; Icon: React.FC<{ className?: string }> }
> = {
  info: {
    shape: '●',
    label: '提示',
    border: 'border-sky-400/60',
    bg: 'bg-slate-900/95',
    text: 'text-sky-200',
    Icon: Info,
  },
  success: {
    shape: '◆',
    label: '完成',
    border: 'border-emerald-400/65',
    bg: 'bg-slate-900/95',
    text: 'text-emerald-200',
    Icon: CheckCircle2,
  },
  warning: {
    shape: '▲',
    label: '注意',
    border: 'border-amber-400/75',
    bg: 'bg-slate-900/95',
    text: 'text-amber-200',
    Icon: AlertTriangle,
  },
  critical: {
    shape: '★',
    label: '重要',
    border: 'border-rose-400/80',
    bg: 'bg-slate-950/95',
    text: 'text-rose-200',
    Icon: ShieldAlert,
  },
};

export const NotificationStack: React.FC<{
  items: NoticeItem[];
  onDismiss: (id: number) => void;
  hasBottomBar: boolean;
}> = ({ items, onDismiss, hasBottomBar }) => {
  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed z-50 flex w-[min(92vw,26rem)] flex-col gap-2"
      style={{
        right: 'max(1rem, var(--safe-zone-x))',
        bottom: hasBottomBar
          ? 'calc(max(0.75rem, var(--safe-zone-y)) + 3.5rem)'
          : 'max(1rem, var(--safe-zone-y))',
      }}
    >
      {items.map((item) => {
        const meta = TONE_META[item.tone];
        const Icon = meta.Icon;
        return (
          <div
            key={item.id}
            role="status"
            className={`animate-toast-in pointer-events-auto flex items-start gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 shadow-2xl backdrop-blur-md ${meta.border} ${meta.bg}`}
          >
            <div className={`mt-0.5 flex shrink-0 items-center gap-1 text-xs font-black ${meta.text}`}>
              <span aria-hidden="true">{meta.shape}</span>
              <Icon className="h-4 w-4" />
            </div>
            <div className={`min-w-0 flex-1 text-sm font-bold leading-snug ${meta.text}`}>
              <span>{item.message}</span>
              {item.count && item.count > 1 && (
                <span className="ml-1.5 inline-block rounded-full bg-white/15 px-1.5 py-0.5 font-mono text-xs text-white">
                  ×{item.count}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label="关闭通知"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const ConsolePromptBar: React.FC<{
  prompts: InputPrompts;
  hasOverlay: boolean;
  onOpenSettings: () => void;
  onAdvanceDay: () => void;
  nextDay: number;
}> = ({ prompts, hasOverlay, onOpenSettings, onAdvanceDay, nextDay }) => {
  // Desktop-only shortcut bar so mobile web screens retain full vertical space
  if (prompts.device === 'touch') return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 hidden sm:block border-t border-slate-800/90 bg-slate-950/92 backdrop-blur-md"
      style={{
        paddingBottom: 'max(0px, env(safe-area-inset-bottom), var(--safe-zone-y))',
      }}
    >
      <div className="hud-safe-x mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 py-2 text-xs text-slate-300">
        <div className="flex items-center gap-2 font-bold text-slate-400">
          <Keyboard className="h-4 w-4 text-emerald-400" />
          <span>键盘快捷键</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-semibold">
          {!hasOverlay ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="game-kbd">{prompts.prevTab}</kbd>
                <kbd className="game-kbd">{prompts.nextTab}</kbd>
                <span>切换分区</span>
              </span>
              <span className="hidden md:inline-flex items-center gap-1.5">
                <kbd className="game-kbd">1-6</kbd>
                <span>直达标签</span>
              </span>
              <button
                type="button"
                onClick={onAdvanceDay}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-emerald-300 hover:bg-emerald-500/15 transition"
              >
                <kbd className="game-kbd">{prompts.advanceDay}</kbd>
                <span>推进 Day {nextDay}</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-slate-200 hover:bg-white/10 transition"
              >
                <kbd className="game-kbd">{prompts.settings}</kbd>
                <span>显示与无障碍</span>
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-200">
              <kbd className="game-kbd">{prompts.back}</kbd>
              <span>返回 / 关闭当前窗口</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const HudSettingsModal: React.FC<{
  settings: UiSettings;
  history: NoticeItem[];
  prompts: InputPrompts;
  onUpdate: (patch: Partial<UiSettings>) => void;
  onToggleMute: () => void;
  onClose: () => void;
}> = ({ settings, history, prompts, onUpdate, onToggleMute, onClose }) => {
  const [section, setSection] = useState<'accessibility' | 'history'>('accessibility');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="HUD 与无障碍设置"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">界面显示与无障碍设置</h2>
              <p className="text-xs text-slate-400">
                遵循高清晰度游戏界面规范 · 专为电脑网页与手机触控优化
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Section Switcher */}
        <div className="flex gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              packSfx.playUiTab();
              setSection('accessibility');
            }}
            className={`flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
              section === 'accessibility'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Eye className="h-4 w-4" />
            显示与无障碍
          </button>
          <button
            type="button"
            onClick={() => {
              packSfx.playUiTab();
              setSection('history');
            }}
            className={`flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
              section === 'history'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Bell className="h-4 w-4" />
            消息日志 ({history.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {section === 'accessibility' ? (
            <div className="space-y-5">
              {/* UI Scale */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black text-white">界面与字号缩放 (UI Scale)</div>
                    <p className="text-xs text-slate-400">按需放大整体字号与按钮，兼顾手机小屏与高分显示器</p>
                  </div>
                  <Monitor className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(
                    [
                      [1, '100% 标准'],
                      [1.12, '112% 舒适大字'],
                      [1.25, '125% 超大字号'],
                    ] as [UiScale, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        packSfx.playUiConfirm();
                        onUpdate({ uiScale: val });
                      }}
                      className={`min-h-[44px] cursor-pointer rounded-xl border text-xs font-black transition ${
                        settings.uiScale === val
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Safe Zone */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-4">
                <div className="text-sm font-black text-white">画面留边安全区 (Safe Area Padding)</div>
                <p className="text-xs text-slate-400">
                  已原生适配手机刘海屏/曲面屏，亦可手动增加两侧留白以提升阅读聚焦度
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(
                    [
                      [0, '0% 默认全幅'],
                      [2.5, '2.5% 适中留边'],
                      [5, '5% 宽裕留边'],
                    ] as [SafeZoneLevel, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        packSfx.playUiConfirm();
                        onUpdate({ safeZone: val });
                      }}
                      className={`min-h-[44px] cursor-pointer rounded-xl border text-xs font-black transition ${
                        settings.safeZone === val
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Colorblind Mode */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-4">
                <div className="text-sm font-black text-white">色觉辅助模式 (Colorblind Mode)</div>
                <p className="text-xs text-slate-400">
                  所有盈亏与价格档位均配备「图形 + 文字 + 色彩」三重冗余编码
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(
                    [
                      ['none', '标准翡翠配色'],
                      ['deuteranopia', '红绿色觉优化'],
                      ['tritanopia', '蓝黄色觉优化'],
                    ] as [ColorblindMode, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        packSfx.playUiConfirm();
                        onUpdate({ colorblindMode: val });
                      }}
                      className={`min-h-[44px] cursor-pointer rounded-xl border text-xs font-black transition ${
                        settings.colorblindMode === val
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    packSfx.playUiTick();
                    onUpdate({ reduceMotion: !settings.reduceMotion });
                  }}
                  className={`flex min-h-[56px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left transition ${
                    settings.reduceMotion
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-xs font-black">减弱动效</div>
                    <div className="text-[11px] opacity-80">{settings.reduceMotion ? '已开启' : '已关闭'}</div>
                  </div>
                  <Sparkles className="h-4 w-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`flex min-h-[56px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left transition ${
                    !settings.sfxMuted
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-xs font-black">全局音效 (M)</div>
                    <div className="text-[11px] opacity-80">{settings.sfxMuted ? '静音' : '开启'}</div>
                  </div>
                  {settings.sfxMuted ? <VolumeX className="h-4 w-4 shrink-0" /> : <Volume2 className="h-4 w-4 shrink-0" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    packSfx.playUiTick();
                    onUpdate({ showPromptBar: !settings.showPromptBar });
                  }}
                  className={`flex min-h-[56px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left transition ${
                    settings.showPromptBar
                      ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                      : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-xs font-black">底部快捷键栏</div>
                    <div className="text-[11px] opacity-80">{settings.showPromptBar ? '桌面显示' : '已隐藏'}</div>
                  </div>
                  <Keyboard className="h-4 w-4 shrink-0" />
                </button>
              </div>

              {/* Shortcuts Reference (Desktop) */}
              <div className="hidden sm:block rounded-xl border border-slate-800 bg-slate-950/50 p-3.5 text-xs text-slate-300">
                <div className="mb-2 font-black text-white">电脑端键盘快捷键一览</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div>
                    <kbd className="game-kbd mr-1">{prompts.prevTab}</kbd>
                    <kbd className="game-kbd mr-1.5">{prompts.nextTab}</kbd>切换主分区
                  </div>
                  <div>
                    <kbd className="game-kbd mr-1.5">1-6</kbd>直达指定分区
                  </div>
                  <div>
                    <kbd className="game-kbd mr-1.5">{prompts.advanceDay}</kbd>开店推进次日
                  </div>
                  <div>
                    <kbd className="game-kbd mr-1.5">{prompts.settings}</kbd>打开显示设置
                  </div>
                  <div>
                    <kbd className="game-kbd mr-1.5">M</kbd>全局音效静音
                  </div>
                  <div>
                    <kbd className="game-kbd mr-1.5">{prompts.back}</kbd>返回 / 关闭弹窗
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {history.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 py-10 text-center text-sm text-slate-400">
                  暂无消息记录。营业成交、评级开盒、绝版售出等关键事件都会留存于此。
                </div>
              ) : (
                history.map((item) => {
                  const meta = TONE_META[item.tone];
                  return (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs"
                    >
                      <div className={`flex items-start gap-2 font-semibold ${meta.text}`}>
                        <span aria-hidden="true">{meta.shape}</span>
                        <span>{item.message}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-slate-500">{item.timestamp}</span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/70 px-5 py-3">
          <span className="text-xs text-slate-400">
            按 <kbd className="game-kbd mx-1">{prompts.back}</kbd> 快速返回游戏
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] cursor-pointer rounded-xl bg-emerald-500 px-6 text-sm font-black text-slate-950 hover:bg-emerald-400 transition"
          >
            完成返回
          </button>
        </div>
      </div>
    </div>
  );
};

/** Safe dangerous-action confirmation dialog with Nintendo-style hold-to-confirm */
export const ConfirmResetModal: React.FC<{
  day: number;
  cash: number;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ day, cash, onConfirm, onCancel }) => {
  const [holdPct, setHoldPct] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const HOLD_MS = 1100;

  const stopHold = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    startRef.current = null;
    setHoldPct(0);
  };

  useEffect(() => () => stopHold(), []);

  const startHold = () => {
    stopHold();
    startRef.current = performance.now();
    const tick = (now: number) => {
      if (startRef.current === null) return;
      const pct = Math.min(100, ((now - startRef.current) / HOLD_MS) * 100);
      setHoldPct(pct);
      if (pct >= 100) {
        stopHold();
        packSfx.playUiConfirm();
        onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="确认重置存档"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl border-2 border-rose-500/65 bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">确认清空当前存档？</h3>
            <p className="mt-1 text-sm text-slate-300">
              当前进度（Day {day} · 资金 ${cash.toFixed(2)}）将被永久重置并回到 Day 1 ($220)。建议先导出 JSON 备份。
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-5 text-sm font-bold text-slate-200 hover:bg-slate-700 transition"
          >
            取消保留
          </button>
          <button
            type="button"
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                e.preventDefault();
                startHold();
              }
            }}
            onKeyUp={(e) => {
              if (e.key === 'Enter' || e.key === ' ') stopHold();
            }}
            className="relative min-h-[44px] cursor-pointer overflow-hidden rounded-xl border border-rose-400/70 bg-rose-950/80 px-5 text-sm font-black text-rose-100 select-none hover:bg-rose-900/80 transition"
          >
            <span
              className="pointer-events-none absolute inset-y-0 left-0 bg-rose-500/80 transition-none"
              style={{ width: `${holdPct}%` }}
            />
            <span className="relative z-10">
              {holdPct > 0 ? `正在重置 ${Math.round(holdPct)}%...` : '按住 1 秒确认重置'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
