import React from 'react';
import * as THREE from 'three';

/**
 * Generates a high-resolution 1024x1536 Emerald TCG Card Back texture for Three.js
 * (used both inside the 3D Booster Pack emerging stack and on the 360° 3D Card Viewer back).
 */
export function createEmeraldCardBackTexture(editionLabel = 'EMERALD TCG'): THREE.CanvasTexture {
  const W = 1024;
  const H = 1536;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Deep sapphire-emerald radial nebula background
  const bg = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 860);
  bg.addColorStop(0, '#0f3d4c');
  bg.addColorStop(0.45, '#092238');
  bg.addColorStop(0.85, '#051020');
  bg.addColorStop(1, '#030812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle concentric energy vortex arcs
  ctx.save();
  ctx.translate(W / 2, H / 2);
  for (let i = 0; i < 18; i++) {
    ctx.rotate((Math.PI * 2) / 18);
    ctx.beginPath();
    ctx.arc(0, 0, 220 + (i % 4) * 95, 0, Math.PI * 0.42);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.16)' : 'rgba(251, 191, 36, 0.14)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.restore();

  // Outer royal gold & emerald double frame
  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  };

  drawRoundRect(36, 36, W - 72, H - 72, 42);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 10;
  ctx.stroke();

  drawRoundRect(60, 60, W - 120, H - 120, 30);
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Corner emerald crystal accents
  const corners = [
    [104, 104],
    [W - 104, 104],
    [104, H - 104],
    [W - 104, H - 104],
  ];
  for (const [cx, cy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(-14, -14, 28, 28);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.strokeRect(-18, -18, 36, 36);
    ctx.restore();
  }

  // Central stylized Pokéball Emerald Crest
  const cx = W / 2;
  const cy = H / 2;
  const R = 215;

  // Outer celestial halo
  ctx.beginPath();
  ctx.arc(cx, cy, R + 46, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top half (crimson-gold metallic)
  ctx.beginPath();
  ctx.arc(cx, cy, R, Math.PI, 0);
  const topGrad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy);
  topGrad.addColorStop(0, '#be123c');
  topGrad.addColorStop(0.5, '#f43f5e');
  topGrad.addColorStop(1, '#9f1239');
  ctx.fillStyle = topGrad;
  ctx.fill();

  // Bottom half (pearl-silver)
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI);
  const botGrad = ctx.createLinearGradient(cx - R, cy, cx + R, cy + R);
  botGrad.addColorStop(0, '#cbd5e1');
  botGrad.addColorStop(0.5, '#f8fafc');
  botGrad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = botGrad;
  ctx.fill();

  // Center band & ring
  ctx.fillStyle = '#09111f';
  ctx.fillRect(cx - R - 4, cy - 22, (R + 4) * 2, 44);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Center glowing emerald core
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.fillStyle = '#09111f';
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  const coreGrad = ctx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, 42);
  coreGrad.addColorStop(0, '#a7f3d0');
  coreGrad.addColorStop(0.5, '#10b981');
  coreGrad.addColorStop(1, '#047857');
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Typography Top & Bottom
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 44px Inter, Arial, sans-serif';
  ctx.fillText('POKÉMON EMERALD', cx, 235);
  ctx.fillStyle = 'rgba(110, 231, 183, 0.85)';
  ctx.font = '700 22px Inter, Arial, sans-serif';
  ctx.fillText('HOENN COLLECTOR EDITION · 386 DEX', cx, 278);

  ctx.save();
  ctx.translate(cx, H - 235);
  ctx.rotate(Math.PI);
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 44px Inter, Arial, sans-serif';
  ctx.fillText('POKÉMON EMERALD', 0, 0);
  ctx.restore();

  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.font = '600 20px monospace';
  ctx.fillText(editionLabel.slice(0, 28), cx, H - 115);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Crisp DOM Card Back used for face-down cards before flip reveal */
export const CardBack: React.FC<{ auraClass?: string; hintLabel?: string }> = ({
  auraClass = 'ring-1 ring-amber-400/50',
  hintLabel,
}) => {
  return (
    <div
      className={`relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#051120] p-2.5 shadow-2xl select-none ${auraClass}`}
    >
      {/* Metallic swirl backdrop */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, #0f3d4c 0%, #092238 45%, #051020 82%, #030812 100%)',
        }}
      />
      {/* Subtle diagonal metallic shimmer */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          background:
            'linear-gradient(125deg, transparent 22%, rgba(253, 224, 71, 0.22) 48%, rgba(52, 211, 153, 0.28) 56%, transparent 80%)',
        }}
      />

      {/* Double inner frame */}
      <div className="relative flex h-full w-full flex-col items-center justify-between rounded-lg border-2 border-amber-400/75 p-3">
        <div className="pointer-events-none absolute inset-1.5 rounded border border-emerald-400/40" />

        <div className="relative z-10 text-center">
          <div className="text-[11px] font-black tracking-[0.22em] text-amber-200">POKÉMON EMERALD</div>
          <div className="text-[8px] font-bold tracking-[0.18em] text-emerald-300/80">COLLECTOR TCG</div>
        </div>

        {/* Central Stylized Pokéball Emerald Crest */}
        <div className="relative z-10 flex items-center justify-center">
          <div className="absolute h-28 w-28 rounded-full border border-dashed border-amber-300/40 animate-[spin_22s_linear_infinite]" />
          <div className="relative h-24 w-24 overflow-hidden rounded-full border-[3px] border-amber-300 shadow-[0_0_24px_rgba(16,185,129,0.45)]">
            <div className="h-1/2 w-full bg-gradient-to-br from-rose-600 via-rose-500 to-rose-800" />
            <div className="h-1/2 w-full bg-gradient-to-br from-slate-200 via-white to-slate-400" />
            <div className="absolute top-1/2 left-0 right-0 h-2.5 -translate-y-1/2 bg-slate-950" />
            <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-300 bg-slate-950">
              <div className="h-5 w-5 rounded-full bg-gradient-to-br from-emerald-200 via-emerald-400 to-emerald-700 shadow-[0_0_10px_#34d399]" />
            </div>
          </div>
        </div>

        <div className="relative z-10 text-center">
          {hintLabel ? (
            <div className="rounded-full bg-slate-950/80 px-3 py-1 text-[10px] font-black tracking-wider text-amber-300 border border-amber-400/40 animate-pulse">
              {hintLabel}
            </div>
          ) : (
            <div className="text-[10px] font-black tracking-[0.2em] text-amber-200/80 rotate-180">
              POKÉMON EMERALD
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
