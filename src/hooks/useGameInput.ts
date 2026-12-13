import { useEffect, useRef, useState } from 'react';

export type InputDeviceType = 'desktop' | 'touch';

export interface InputPrompts {
  device: InputDeviceType;
  confirm: string;
  back: string;
  prevTab: string;
  nextTab: string;
  settings: string;
  advanceDay: string;
}

const DESKTOP_PROMPTS: Omit<InputPrompts, 'device'> = {
  confirm: 'Enter',
  back: 'Esc',
  prevTab: 'Q',
  nextTab: 'E',
  settings: 'O',
  advanceDay: 'Shift+Enter',
};

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return (el as HTMLElement).isContentEditable;
}

export interface GameInputHandlers {
  onPrevTab: () => void;
  onNextTab: () => void;
  onSelectTabIndex: (index: number) => void;
  onBack: () => void;
  onToggleSettings: () => void;
  onToggleMute: () => void;
  onAdvanceDay: () => void;
  hasBlockingOverlay: boolean;
}

export function useGameInput(handlers: GameInputHandlers): InputPrompts {
  const [device, setDevice] = useState<InputDeviceType>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      return 'touch';
    }
    return 'desktop';
  });
  const lastSwitchRef = useRef(0);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const setDeviceThrottled = (next: InputDeviceType) => {
    const now = performance.now();
    if (now - lastSwitchRef.current < 220) return;
    lastSwitchRef.current = now;
    setDevice((prev) => (prev === next ? prev : next));
  };

  useEffect(() => {
    const onTouch = () => setDeviceThrottled('touch');
    const onMouse = (e: MouseEvent) => {
      if (Math.abs(e.movementX) > 2 || Math.abs(e.movementY) > 2) {
        setDeviceThrottled('desktop');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      setDeviceThrottled('desktop');
      const h = handlersRef.current;

      if (e.key === 'Escape') {
        e.preventDefault();
        h.onBack();
        return;
      }

      if (isEditableElement(document.activeElement)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();

      if (key === 'm') {
        e.preventDefault();
        h.onToggleMute();
        return;
      }

      if (key === 'o' || key === ',') {
        e.preventDefault();
        h.onToggleSettings();
        return;
      }

      if (h.hasBlockingOverlay) return;

      if (key === 'q' || e.key === '[') {
        e.preventDefault();
        h.onPrevTab();
      } else if (key === 'e' || e.key === ']') {
        e.preventDefault();
        h.onNextTab();
      } else if (e.key >= '1' && e.key <= '6') {
        e.preventDefault();
        h.onSelectTabIndex(Number(e.key) - 1);
      } else if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault();
        h.onAdvanceDay();
      }
    };

    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('mousemove', onMouse, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('mousemove', onMouse);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return {
    device,
    ...DESKTOP_PROMPTS,
  };
}
