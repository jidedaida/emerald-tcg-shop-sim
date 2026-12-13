/**
 * Lightweight 2D Spring Physics Controller ported from simeydotme/pokemon-cards-css.
 * Drives --rotate-x/y, --pointer-x/y, --pointer-from-center/left/top, --background-x/y, --card-opacity.
 * Automatically stops RAF when settled (zero idle CPU overhead across 386-card grids)
 * and respects prefers-reduced-motion / in-game data-reduce-motion.
 */

class Spring2D {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx = 0;
  vy = 0;
  stiffness: number;
  damping: number;

  constructor(x: number, y: number, stiffness = 0.08, damping = 0.28) {
    this.x = x;
    this.y = y;
    this.tx = x;
    this.ty = y;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  set(tx: number, ty: number, stiffness: number, damping: number) {
    this.tx = tx;
    this.ty = ty;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(): boolean {
    const ax = (this.tx - this.x) * this.stiffness;
    const ay = (this.ty - this.y) * this.stiffness;
    this.vx = (this.vx + ax) * (1 - this.damping);
    this.vy = (this.vy + ay) * (1 - this.damping);
    this.x += this.vx;
    this.y += this.vy;
    return (
      Math.abs(this.tx - this.x) +
        Math.abs(this.ty - this.y) +
        Math.abs(this.vx) +
        Math.abs(this.vy) >
      0.01
    );
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

function adjust(v: number, fromMin: number, fromMax: number, toMin: number, toMax: number): number {
  return toMin + ((toMax - toMin) * (v - fromMin)) / (fromMax - fromMin);
}

export function isReduceMotionEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.dataset.reduceMotion === 'true') return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export interface CardSpringController {
  pointerMove: (nx: number, ny: number) => void;
  pointerLeave: () => void;
  dispose: () => void;
}

export function createCardSpringController(
  getEl: () => HTMLElement | null,
  restOpacity = 0.28
): CardSpringController {
  const rot = new Spring2D(0, 0);
  const ptr = new Spring2D(50, 50);
  const bg = new Spring2D(50, 50);
  const op = new Spring2D(restOpacity, 0);
  let rafId: number | null = null;
  let disposed = false;

  const writeVars = () => {
    const el = getEl();
    if (!el) return;
    const distFromCenter = clamp(Math.hypot(ptr.x - 50, ptr.y - 50) / 50, 0, 1);
    el.style.setProperty('--rotate-x', `${rot.x.toFixed(2)}deg`);
    el.style.setProperty('--rotate-y', `${rot.y.toFixed(2)}deg`);
    el.style.setProperty('--pointer-x', `${ptr.x.toFixed(2)}%`);
    el.style.setProperty('--pointer-y', `${ptr.y.toFixed(2)}%`);
    el.style.setProperty('--pointer-from-left', (ptr.x / 100).toFixed(3));
    el.style.setProperty('--pointer-from-top', (ptr.y / 100).toFixed(3));
    el.style.setProperty('--pointer-from-center', distFromCenter.toFixed(3));
    el.style.setProperty('--background-x', `${bg.x.toFixed(2)}%`);
    el.style.setProperty('--background-y', `${bg.y.toFixed(2)}%`);
    el.style.setProperty('--card-opacity', op.x.toFixed(3));
  };

  const tick = () => {
    if (disposed) {
      rafId = null;
      return;
    }
    const a = rot.step();
    const b = ptr.step();
    const c = bg.step();
    const d = op.step();
    writeVars();
    if (a || b || c || d) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  };

  const kick = () => {
    if (rafId === null && !disposed) {
      rafId = requestAnimationFrame(tick);
    }
  };

  return {
    pointerMove(nx: number, ny: number) {
      if (disposed || isReduceMotionEnabled()) return;
      const px = clamp(nx * 100, 0, 100);
      const py = clamp(ny * 100, 0, 100);
      const cx = px - 50;
      const cy = py - 50;
      rot.set(-(cx / 3.4), cy / 3.4, 0.085, 0.28);
      ptr.set(px, py, 0.085, 0.28);
      bg.set(adjust(px, 0, 100, 35, 65), adjust(py, 0, 100, 32, 68), 0.085, 0.28);
      op.set(1, 0, 0.095, 0.3);
      kick();
    },
    pointerLeave() {
      if (disposed) return;
      if (isReduceMotionEnabled()) {
        rot.x = 0; rot.y = 0;
        ptr.x = 50; ptr.y = 50;
        bg.x = 50; bg.y = 50;
        op.x = restOpacity;
        writeVars();
        return;
      }
      rot.set(0, 0, 0.028, 0.17);
      ptr.set(50, 50, 0.028, 0.17);
      bg.set(50, 50, 0.028, 0.17);
      op.set(restOpacity, 0, 0.028, 0.17);
      kick();
    },
    dispose() {
      disposed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
  };
}
