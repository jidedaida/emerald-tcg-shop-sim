import { useLayoutEffect, useRef, type ReactNode } from 'react';

// Focus a neutral surface, not the first action (which Enter might immediately trigger).
export function FocusLayer({ children, inactive = false }: { children: ReactNode; inactive?: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const previous = document.activeElement;
    layer.current?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement) {
        queueMicrotask(() => previous.focus({ preventScroll: true }));
      }
    };
  }, []);
  return <div ref={layer} tabIndex={-1} inert={inactive} className="outline-none">{children}</div>;
}
