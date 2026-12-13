import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Finish, Rarity } from '../types';
import { createCardSpringController, type CardSpringController } from '../utils/cardSpring';

/** Official high-resolution (660x921) Pokémon TCG card back bundled locally in public/assets/ */
export const CARD_BACK_IMAGE = './assets/card-back.jpg';

export function loadOfficialCardBackTexture(anisotropy = 8, srgb = false): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(CARD_BACK_IMAGE);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export interface BackCraftStyle {
  /** Edge border color/gradient visible when fanned out in a deck */
  edgeStripClass: string;
  /** Frame glow around card back */
  frameClass: string;
  /** Back surface craft overlay class (kept for backward compatibility) */
  surfaceOverlayClass: string;
  /** Short edge label for collector excitement (only hints craft, never spoils Pokemon name) */
  edgeTag: string;
  /** Whether this card has a noticeable rare rim when fanning */
  isRareEdge: boolean;
}

/**
 * Maps every rarity + transverse finish to a distinct, collector-readable
 * back & edge craftsmanship treatment (clean matte blue back for normal finish,
 * differentiated rim edges for fan-peek, plus special finishes for mirror / ball holos).
 */
export function getBackCraftStyle(rarity: Rarity, finish: Finish = 'normal'): BackCraftStyle {
  if (rarity === 'UR') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-amber-200 via-yellow-400 via-amber-500 to-yellow-200 shadow-[0_0_16px_rgba(251,191,36,0.95)]',
      frameClass: 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.68)]',
      surfaceOverlayClass: '',
      edgeTag: '纯金浮雕边',
      isRareEdge: true,
    };
  }
  if (rarity === 'SAR') {
    return {
      edgeStripClass: 'back-edge-rgb shadow-[0_0_18px_rgba(244,114,182,0.95)]',
      frameClass: 'ring-2 ring-pink-400 shadow-[0_0_24px_rgba(244,114,182,0.65)]',
      surfaceOverlayClass: '',
      edgeTag: 'RGB 彩虹流光边',
      isRareEdge: true,
    };
  }
  if (finish === 'masterball') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-fuchsia-400 via-purple-500 to-amber-300 shadow-[0_0_16px_rgba(217,70,239,0.95)]',
      frameClass: 'ring-2 ring-fuchsia-400 shadow-[0_0_20px_rgba(217,70,239,0.65)]',
      surfaceOverlayClass: '',
      edgeTag: '紫金大师球边',
      isRareEdge: true,
    };
  }
  if (rarity === 'SSR') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-cyan-200 via-fuchsia-400 to-white shadow-[0_0_14px_rgba(232,121,249,0.85)]',
      frameClass: 'ring-2 ring-fuchsia-300 shadow-[0_0_18px_rgba(232,121,249,0.58)]',
      surfaceOverlayClass: '',
      edgeTag: '银晶色违边',
      isRareEdge: true,
    };
  }
  if (rarity === 'SR') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-violet-300 via-purple-500 to-sky-300 shadow-[0_0_14px_rgba(168,85,247,0.85)]',
      frameClass: 'ring-2 ring-purple-400 shadow-[0_0_18px_rgba(168,85,247,0.55)]',
      surfaceOverlayClass: '',
      edgeTag: '紫银浮雕边',
      isRareEdge: true,
    };
  }
  if (rarity === 'ACE') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-pink-400 via-rose-500 to-fuchsia-500 shadow-[0_0_16px_rgba(236,72,153,0.9)]',
      frameClass: 'ring-2 ring-pink-500 shadow-[0_0_20px_rgba(236,72,153,0.6)]',
      surfaceOverlayClass: '',
      edgeTag: '桃红激光边',
      isRareEdge: true,
    };
  }
  if (rarity === 'AR' || rarity === 'S') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-emerald-300 via-teal-200 to-cyan-300 shadow-[0_0_12px_rgba(45,212,191,0.8)]',
      frameClass: 'ring-2 ring-teal-300 shadow-[0_0_16px_rgba(45,212,191,0.45)]',
      surfaceOverlayClass: '',
      edgeTag: rarity === 'S' ? '冰晶色违边' : '翡翠珠光边',
      isRareEdge: true,
    };
  }
  if (rarity === 'RR') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-slate-100 via-sky-300 to-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.75)]',
      frameClass: 'ring-1 ring-indigo-300/85 shadow-[0_0_12px_rgba(99,102,241,0.4)]',
      surfaceOverlayClass: '',
      edgeTag: '亮银星光边',
      isRareEdge: true,
    };
  }
  if (finish === 'pokeball') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-rose-300 via-white to-slate-300',
      frameClass: 'ring-1 ring-rose-300/75',
      surfaceOverlayClass: '',
      edgeTag: '银红精灵球边',
      isRareEdge: true,
    };
  }
  if (rarity === 'R' || finish === 'mirror') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-slate-200 via-sky-200 to-slate-400',
      frameClass: 'ring-1 ring-slate-600/80',
      surfaceOverlayClass: '',
      edgeTag: '银灰平闪边',
      isRareEdge: false,
    };
  }
  // C / U Normal matte cardstock
  return {
    edgeStripClass: 'bg-slate-600/90',
    frameClass: 'ring-1 ring-slate-700/90',
    surfaceOverlayClass: '',
    edgeTag: '普通哑光边',
    isRareEdge: false,
  };
}

/**
 * Clean Scheme B Card Back:
 * - Official 0.718 aspect ratio + elliptical PTCG corners + Spring 3D tilt & gentle glare
 * - Normal finish preserves authentic clean blue Pokémon card back (subtle paper grain only + 4px rim edge)
 * - Special finishes (mirror / pokeball / masterball) render restrained pointer-masked holo watermarks
 */
export const CardBack: React.FC<{
  rarity?: Rarity;
  finish?: Finish;
  auraClass?: string;
  hintLabel?: string;
  disableTilt?: boolean;
}> = ({ rarity = 'C', finish = 'normal', auraClass, hintLabel, disableTilt = false }) => {
  const style = getBackCraftStyle(rarity, finish);
  const backRef = useRef<HTMLDivElement>(null);
  const springRef = useRef<CardSpringController | null>(null);

  useEffect(() => {
    if (disableTilt) return;
    const ctrl = createCardSpringController(() => backRef.current, 0.28);
    springRef.current = ctrl;
    return () => {
      ctrl.dispose();
      springRef.current = null;
    };
  }, [disableTilt]);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disableTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    springRef.current?.pointerMove(nx, ny);
  };

  const onPointerLeave = () => {
    if (disableTilt) return;
    springRef.current?.pointerLeave();
  };

  return (
    <div
      ref={backRef}
      className="ptcg-back"
      data-rarity={rarity}
      data-finish={finish}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div className={`ptcg-back__rotator ${auraClass ?? style.frameClass}`}>
        <img
          src={CARD_BACK_IMAGE}
          alt="Pokémon TCG Card Back"
          draggable={false}
          className="h-full w-full object-cover"
        />

        {/* Subtle matte cardstock paper texture + restrained high-rarity inner rim */}
        <div className="ptcg-back__craft" />

        {/* Only active when finish is mirror / pokeball / masterball */}
        {finish !== 'normal' && <div className="ptcg-back__finish" />}

        {/* Gentle directional paper/satin specular glare */}
        <div className="ptcg-back__glare" />

        {/* Prominent Metallic Rim Strip on Right & Top edges (visible when fanning a deck!) */}
        <div className={`pointer-events-none absolute top-0 right-0 bottom-0 z-10 w-[4px] ${style.edgeStripClass}`} />
        <div className={`pointer-events-none absolute top-0 right-0 left-0 z-10 h-[3px] ${style.edgeStripClass}`} />

        {hintLabel && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-10 flex justify-center">
            <div className="animate-pulse rounded-full border border-amber-400/50 bg-slate-950/85 px-3.5 py-1 text-[10px] font-black tracking-wider text-amber-300 shadow-lg backdrop-blur-sm">
              {hintLabel}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
