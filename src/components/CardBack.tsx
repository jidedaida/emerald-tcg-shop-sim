import React from 'react';
import * as THREE from 'three';

/** Official high-resolution (660x921) Pokémon TCG card back bundled locally in public/assets/ */
export const CARD_BACK_IMAGE = './assets/card-back.jpg';

/**
 * Loads the official Pokémon TCG card back image as a Three.js Texture.
 * Set `srgb = true` for standard PBR materials (MeshPhysicalMaterial),
 * or `srgb = false` for custom GLSL shaders that apply gamma manually.
 */
export function loadOfficialCardBackTexture(anisotropy = 8, srgb = false): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(CARD_BACK_IMAGE);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/** Crisp DOM Card Back using the official high-resolution Pokémon TCG card back */
export const CardBack: React.FC<{ auraClass?: string; hintLabel?: string }> = ({
  auraClass = 'ring-1 ring-sky-400/50',
  hintLabel,
}) => {
  return (
    <div
      className={`relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#0b3b75] shadow-2xl select-none ${auraClass}`}
    >
      <img
        src={CARD_BACK_IMAGE}
        alt="Pokémon TCG Card Back"
        draggable={false}
        className="h-full w-full object-cover"
      />
      {/* Subtle satin light sheen */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          background:
            'linear-gradient(125deg, transparent 25%, rgba(255, 255, 255, 0.45) 50%, transparent 75%)',
        }}
      />
      {hintLabel && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3.5 flex justify-center">
          <div className="rounded-full bg-slate-950/82 px-3.5 py-1 text-[10px] font-black tracking-wider text-amber-300 border border-amber-400/50 shadow-lg backdrop-blur-sm animate-pulse">
            {hintLabel}
          </div>
        </div>
      )}
    </div>
  );
};
