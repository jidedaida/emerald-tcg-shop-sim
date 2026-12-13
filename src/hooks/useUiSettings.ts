import { useCallback, useEffect, useState } from 'react';
import { packSfx } from '../utils/sfx';

export type UiScale = 1 | 1.12 | 1.25;
export type SafeZoneLevel = 0 | 2.5 | 5;
export type ColorblindMode = 'none' | 'deuteranopia' | 'tritanopia';

export interface UiSettings {
  uiScale: UiScale;
  safeZone: SafeZoneLevel;
  colorblindMode: ColorblindMode;
  reduceMotion: boolean;
  showPromptBar: boolean;
  sfxMuted: boolean;
}

const STORAGE_KEY = 'emerald_tcg_ui_settings_v1';

function getSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function loadSettings(): UiSettings {
  const defaults: UiSettings = {
    uiScale: 1,
    safeZone: 0,
    colorblindMode: 'none',
    reduceMotion: getSystemReducedMotion(),
    showPromptBar: true,
    sfxMuted: packSfx.muted,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UiSettings>;
    return {
      uiScale: parsed.uiScale === 1.12 || parsed.uiScale === 1.25 ? parsed.uiScale : 1,
      safeZone: parsed.safeZone === 2.5 || parsed.safeZone === 5 ? parsed.safeZone : 0,
      colorblindMode:
        parsed.colorblindMode === 'deuteranopia' || parsed.colorblindMode === 'tritanopia'
          ? parsed.colorblindMode
          : 'none',
      reduceMotion: typeof parsed.reduceMotion === 'boolean' ? parsed.reduceMotion : defaults.reduceMotion,
      showPromptBar: typeof parsed.showPromptBar === 'boolean' ? parsed.showPromptBar : true,
      sfxMuted: typeof parsed.sfxMuted === 'boolean' ? parsed.sfxMuted : packSfx.muted,
    };
  } catch {
    return defaults;
  }
}

export function useUiSettings() {
  const [settings, setSettings] = useState<UiSettings>(() => loadSettings());

  useEffect(() => {
    const root = document.documentElement;
    // Scale root font-size proportionally (rem-based Tailwind layout scales cleanly!)
    root.style.fontSize = `${Math.round(settings.uiScale * 100)}%`;
    root.style.setProperty('--safe-zone-x', `${settings.safeZone}vw`);
    root.style.setProperty('--safe-zone-y', `${settings.safeZone}vh`);
    root.dataset.colorblind = settings.colorblindMode;
    root.dataset.reduceMotion = settings.reduceMotion ? 'true' : 'false';
    packSfx.muted = settings.sfxMuted;

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota error
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<UiSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleMute = useCallback(() => {
    setSettings((prev) => {
      const nextMuted = !prev.sfxMuted;
      packSfx.muted = nextMuted;
      if (!nextMuted) {
        packSfx.playUiTick();
      }
      return { ...prev, sfxMuted: nextMuted };
    });
  }, []);

  return { settings, updateSettings, toggleMute };
}
