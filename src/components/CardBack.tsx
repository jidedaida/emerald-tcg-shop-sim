import React from 'react';
import * as THREE from 'three';
import type { Finish, Rarity } from '../types';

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
  /** Back surface craft overlay class */
  surfaceOverlayClass: string;
  /** Short edge label for collector excitement (only hints craft, never spoils Pokemon name) */
  edgeTag: string;
  /** Whether this card has a noticeable rare rim when fanning */
  isRareEdge: boolean;
}

/**
 * Maps every rarity + transverse finish to a distinct, collector-readable
 * back & edge craftsmanship treatment (matte gray edge vs silver vs pink ACE vs RGB SAR vs Gold UR).
 */
export function getBackCraftStyle(rarity: Rarity, finish: Finish = 'normal'): BackCraftStyle {
  if (rarity === 'UR') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-amber-200 via-yellow-400 via-amber-500 to-yellow-200 shadow-[0_0_16px_rgba(251,191,36,0.95)]',
      frameClass: 'ring-2 ring-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.75)]',
      surfaceOverlayClass: 'back-craft-ur',
      edgeTag: '纯金浮雕边',
      isRareEdge: true,
    };
  }
  if (rarity === 'SAR') {
    return {
      edgeStripClass: 'back-edge-rgb shadow-[0_0_18px_rgba(244,114,182,0.95)]',
      frameClass: 'ring-2 ring-pink-400 shadow-[0_0_26px_rgba(244,114,182,0.7)]',
      surfaceOverlayClass: 'back-craft-sar',
      edgeTag: 'RGB 彩虹流光边',
      isRareEdge: true,
    };
  }
  if (finish === 'masterball') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-fuchsia-400 via-purple-500 to-amber-300 shadow-[0_0_16px_rgba(217,70,239,0.95)]',
      frameClass: 'ring-2 ring-fuchsia-400 shadow-[0_0_22px_rgba(217,70,239,0.7)]',
      surfaceOverlayClass: 'back-craft-masterball',
      edgeTag: '紫金大师球边',
      isRareEdge: true,
    };
  }
  if (rarity === 'SSR') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-cyan-200 via-fuchsia-400 to-white shadow-[0_0_14px_rgba(232,121,249,0.85)]',
      frameClass: 'ring-2 ring-fuchsia-300 shadow-[0_0_20px_rgba(232,121,249,0.65)]',
      surfaceOverlayClass: 'back-craft-shiny',
      edgeTag: '银晶色违边',
      isRareEdge: true,
    };
  }
  if (rarity === 'SR') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-violet-300 via-purple-500 to-sky-300 shadow-[0_0_14px_rgba(168,85,247,0.85)]',
      frameClass: 'ring-2 ring-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.6)]',
      surfaceOverlayClass: 'back-craft-sr',
      edgeTag: '紫银浮雕边',
      isRareEdge: true,
    };
  }
  if (rarity === 'ACE') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-pink-400 via-rose-500 to-fuchsia-500 shadow-[0_0_16px_rgba(236,72,153,0.9)]',
      frameClass: 'ring-2 ring-pink-500 shadow-[0_0_22px_rgba(236,72,153,0.65)]',
      surfaceOverlayClass: 'back-craft-ace',
      edgeTag: '桃红激光边',
      isRareEdge: true,
    };
  }
  if (rarity === 'AR' || rarity === 'S') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-emerald-300 via-teal-200 to-cyan-300 shadow-[0_0_12px_rgba(45,212,191,0.8)]',
      frameClass: 'ring-2 ring-teal-300 shadow-[0_0_18px_rgba(45,212,191,0.5)]',
      surfaceOverlayClass: 'back-craft-ar',
      edgeTag: rarity === 'S' ? '冰晶色违边' : '翡翠珠光边',
      isRareEdge: true,
    };
  }
  if (rarity === 'RR') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-slate-100 via-sky-300 to-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.75)]',
      frameClass: 'ring-2 ring-indigo-300/90 shadow-[0_0_14px_rgba(99,102,241,0.5)]',
      surfaceOverlayClass: 'back-craft-rr',
      edgeTag: '亮银星光边',
      isRareEdge: true,
    };
  }
  if (finish === 'pokeball') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-rose-300 via-white to-slate-300',
      frameClass: 'ring-1 ring-rose-300/80',
      surfaceOverlayClass: 'back-craft-pokeball',
      edgeTag: '银红精灵球边',
      isRareEdge: true,
    };
  }
  if (rarity === 'R' || finish === 'mirror') {
    return {
      edgeStripClass: 'bg-gradient-to-b from-slate-200 via-sky-200 to-slate-400',
      frameClass: 'ring-1 ring-sky-300/70',
      surfaceOverlayClass: 'back-craft-r',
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
 * Crisp DOM Card Back using the official high-resolution Pokémon TCG card back
 * WITH true rarity-tiered back & border craftsmanship differentiation!
 */
export const CardBack: React.FC<{
  rarity?: Rarity;
  finish?: Finish;
  auraClass?: string;
  hintLabel?: string;
}> = ({ rarity = 'C', finish = 'normal', auraClass, hintLabel }) => {
  const style = getBackCraftStyle(rarity, finish);

  return (
    <div
      className={`relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#0b3b75] shadow-2xl select-none ${
        auraClass ?? style.frameClass
      }`}
    >
      <img
        src={CARD_BACK_IMAGE}
        alt="Pokémon TCG Card Back"
        draggable={false}
        className="h-full w-full object-cover"
      />

      {/* Rarity-differentiated card back surface craftsmanship (embossing / RGB / gold / ACE / ball watermark) */}
      {style.surfaceOverlayClass && (
        <div className={`${style.surfaceOverlayClass} pointer-events-none absolute inset-0`} />
      )}

      {/* Prominent Metallic Rim Strip on Right & Top edges (visible when fanning a deck!) */}
      <div className={`pointer-events-none absolute top-0 right-0 bottom-0 w-[4px] ${style.edgeStripClass}`} />
      <div className={`pointer-events-none absolute top-0 left-0 right-0 h-[3px] ${style.edgeStripClass}`} />

      {hintLabel && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3.5 flex justify-center">
          <div className="rounded-full bg-slate-950/85 px-3.5 py-1 text-[10px] font-black tracking-wider text-amber-300 border border-amber-400/50 shadow-lg backdrop-blur-sm animate-pulse">
            {hintLabel}
          </div>
        </div>
      )}
    </div>
  );
};
