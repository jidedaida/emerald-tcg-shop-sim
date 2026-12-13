import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { CardTemplate, Finish, GradeRank, Rarity } from '../types';
import { tcgdexImg } from '../data/catalog';
import { FINISH_LABELS, RARITY_LABELS } from '../engine/economy';
import { CARD_BACK_IMAGE } from './CardBack';

interface Props {
  card: CardTemplate;
  finish?: Finish;
  grade?: GradeRank;
  onClose: () => void;
}

const VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHARED_GLSL = `
precision highp float;
varying vec2 vUv;
uniform float uTime, uFoil, uScale, uDepth, uBgDepth, uSafeScale;
uniform vec2 uSafeOffset;
uniform vec3 uView;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 spectrum(float t){t=fract(t);vec3 pink=vec3(1.,.32,.62),yellow=vec3(1.,.85,.32),blue=vec3(.22,.62,1.);if(t<.35)return mix(pink,yellow,t/.35);if(t<.7)return mix(yellow,blue,(t-.35)/.35);return mix(blue,vec3(1.),(t-.7)/.3);}
vec3 overlay(vec3 b,vec3 f){return mix(2.*b*f,1.-2.*(1.-b)*(1.-f),step(vec3(.5),b));}
float inside(vec2 p){return step(0.,p.x)*step(0.,p.y)*step(p.x,1.)*step(p.y,1.);}
vec2 parallax(vec2 p,float s,float d){return (p-.5)*s+.5+uView.xy/max(abs(uView.z),.35)*d*.14;}
float wave(vec2 p){vec2 a=p+uView.xy*2.4;return .5+.5*sin((a.x*.848-a.y*.530)*6.283*.55+7.*noise(a*1.5));}
float star(vec2 p){
  vec2 q=p*105.,id=floor(q),f=fract(q);
  float first=9.,second=9.;
  for(int y=-1;y<=1;y++){
    for(int x=-1;x<=1;x++){
      vec2 g=vec2(float(x),float(y));
      vec2 o=vec2(hash(id+g),hash(id+g+43.3));
      float d=length(g+o-f);
      if(d<first){second=first;first=d;}else second=min(second,d);
    }
  }
  float edge=1.-smoothstep(.01,.035,second-first);
  float sparse=step(.90,hash(id+8.8));
  float twinkle=pow(.5+.5*sin(uTime*1.8+hash(id)*30.+uView.x*27.+uView.y*21.),6.);
  return edge*sparse*twinkle;
}

// Segment distance helper for crisp 'M' glyph on Master Ball watermark
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

// Procedural SDF Poké Ball / Master Ball holographic watermark tile pattern!
// Returns vec2(ballLineMask, masterEmblemMask)
vec2 ballWatermark(vec2 uv, bool isMaster) {
  vec2 grid = vec2(uv.x * 5.0, uv.y * 7.5);
  float row = floor(grid.y);
  grid.x += mod(row, 2.0) * 0.5; // Staggered brick tiling like official PTCG 151 / Terastal Festival
  vec2 p = fract(grid) - 0.5;

  float d = length(p);
  float outerRing = 1.0 - smoothstep(0.018, 0.036, abs(d - 0.34));
  float innerRing = 1.0 - smoothstep(0.016, 0.032, abs(d - 0.105));
  float centerDot = 1.0 - smoothstep(0.035, 0.055, d);
  float band = (1.0 - smoothstep(0.014, 0.028, abs(p.y))) * step(0.11, d) * step(d, 0.34);

  float ball = clamp(outerRing + innerRing + centerDot * 0.65 + band, 0.0, 1.0);
  float emblem = 0.0;

  if (isMaster) {
    // Iconic twin side domes on upper half of Master Ball
    float leftBump = 1.0 - smoothstep(0.075, 0.095, length(p - vec2(-0.175, 0.165)));
    float rightBump = 1.0 - smoothstep(0.075, 0.095, length(p - vec2(0.175, 0.165)));
    // Crisp 'M' glyph centered on top dome
    float m1 = sdSegment(p, vec2(-0.085, 0.13), vec2(-0.065, 0.25));
    float m2 = sdSegment(p, vec2(-0.065, 0.25), vec2(0.0, 0.175));
    float m3 = sdSegment(p, vec2(0.0, 0.175), vec2(0.065, 0.25));
    float m4 = sdSegment(p, vec2(0.065, 0.25), vec2(0.085, 0.13));
    float mDist = min(min(m1, m2), min(m3, m4));
    float mGlyph = 1.0 - smoothstep(0.014, 0.028, mDist);
    emblem = clamp((leftBump + rightBump) * 0.55 + mGlyph, 0.0, 1.0);
  }
  return vec2(ball, emblem);
}

// Fine concentric PTCG fingerprint relief engraving (SR / SAR / UR)
float reliefEngraving(vec2 uv) {
  vec2 c = (uv - vec2(0.5, 0.48)) * vec2(1.0, 1.5);
  float r = length(c) * 175.0 + noise(uv * 11.0) * 6.5;
  return 0.5 + 0.5 * sin(r);
}
`;

// Authentic Holo Card Studio 4-layer parallax fragment shader (for our ukiyo-e SAR / UR flagship cards)
const MULTI_LAYER_FRAGMENT =
  SHARED_GLSL +
  `
uniform sampler2D tSubject, tBackground, tText, tLine;
uniform float uCraftMode;
void main() {
  vec2 uv = vUv;
  vec2 su = parallax(uv, uScale, uDepth) * uSafeScale + uSafeOffset;
  vec2 bu = parallax(uv, 1.0, uBgDepth);
  vec4 sub = texture2D(tSubject, clamp(su, 0.0, 1.0));
  sub.a *= inside(su);
  vec3 bg = texture2D(tBackground, clamp(bu, 0.0, 1.0)).rgb;
  float w = wave(uv);
  float relief = reliefEngraving(uv);
  vec3 foil = uCraftMode > 7.5
    ? mix(vec3(0.95, 0.72, 0.20), vec3(1.0, 0.96, 0.72), w)
    : spectrum(w * 0.8 + noise(uv * 5.0) * 0.12);

  vec3 subject = mix(sub.rgb, overlay(sub.rgb, foil), uFoil * 0.28);
  bg = mix(bg, overlay(bg, foil), uFoil * 0.36);
  vec3 col = mix(bg, subject, sub.a);

  float sweep = pow(max(0.0, sin((uv.x * 0.83 + uv.y * 0.35 + uView.x * 1.8 + uView.y * 0.9) * 6.283)), 12.0);
  col += foil * sweep * uFoil * (0.26 + relief * 0.14);
  float line = 1.0 - smoothstep(0.06, 0.25, texture2D(tLine, clamp(su, 0.0, 1.0)).r);
  col += vec3(1.0, 0.94, 0.78) * line * inside(su) * sub.a * sweep * uFoil * 0.24;
  col += (uCraftMode > 7.5 ? vec3(1.0, 0.88, 0.5) : vec3(0.66, 0.86, 1.0)) * star(bu) * uFoil * 0.65 * (1.0 - sub.a * 0.65);

  vec4 text = texture2D(tText, uv);
  col = mix(col, text.rgb, text.a);
  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Rarity-differentiated & PokéBall/MasterBall SDF single-layer shader (for all TCGdex cards!)
// uCraftMode: 0=C/U matte, 1=R vertical, 2=RR ex starburst, 3=ACE pink grid, 4=AR soft holo,
//             5=SR relief, 6=S/SSR shiny, 7=SAR relief+glitter, 8=UR gold relief
// uFinishMode: 0=normal, 1=mirror, 2=pokeball, 3=masterball
const SINGLE_LAYER_FRAGMENT =
  SHARED_GLSL +
  `
uniform sampler2D tCard;
uniform float uCraftMode;
uniform float uFinishMode;
void main() {
  vec2 uv = vUv;
  vec3 base = texture2D(tCard, uv).rgb;
  vec3 col = base;

  float w = wave(uv);
  float sweep = pow(max(0.0, sin((uv.x * 0.82 + uv.y * 0.36 + uView.x * 1.9 + uView.y * 1.0) * 6.283)), 10.0);
  float relief = reliefEngraving(uv);

  // --- 1. Base Rarity Craftsmanship ---
  if (uCraftMode < 0.5) {
    // C / U Matte Cardstock: genuine soft diffuse paper feel, NO fake rainbow holo!
    float paperGrain = (noise(uv * 160.0) - 0.5) * 0.025;
    float softDiff = 0.94 + 0.08 * clamp(dot(normalize(uView), vec3(0.0, 0.2, 1.0)), 0.0, 1.0);
    col = base * softDiff + vec3(paperGrain);
  } else if (uCraftMode < 1.5) {
    // R (Rare): Classic vertical cosmic holo bars
    float bars = 0.5 + 0.5 * sin((uv.x * 26.0 + uView.x * 7.0));
    vec3 foil = spectrum(uv.x * 1.4 + uView.x * 0.9 + bars * 0.25);
    col = mix(col, overlay(col, foil), uFoil * 0.18 * (0.5 + bars * 0.5));
    col += foil * sweep * uFoil * 0.16;
  } else if (uCraftMode < 2.5) {
    // RR (Double Rare / ex): SV Starburst & crisscross crystal diamond foil
    float cross1 = 0.5 + 0.5 * sin((uv.x + uv.y) * 42.0 + uView.x * 8.0);
    float cross2 = 0.5 + 0.5 * sin((uv.x - uv.y) * 42.0 - uView.y * 8.0);
    float crystal = pow(cross1 * cross2, 1.6);
    vec3 foil = spectrum(w * 0.75 + crystal * 0.25);
    col = mix(col, overlay(col, foil), uFoil * 0.24);
    col += foil * (sweep * 0.26 + crystal * 0.16) * uFoil;
    col += vec3(0.85, 0.93, 1.0) * star(uv * 0.9) * uFoil * 0.45;
  } else if (uCraftMode < 3.5) {
    // ACE SPEC: Iconic vibrant magenta-pink laser grid & glowing rim
    vec3 pinkLaser = mix(vec3(1.0, 0.15, 0.58), vec3(1.0, 0.72, 0.92), w);
    float grid = step(0.84, fract((uv.x + uv.y) * 18.0)) + step(0.84, fract((uv.x - uv.y) * 18.0));
    vec2 edgeD = abs(uv - 0.5);
    float rim = smoothstep(0.42, 0.49, max(edgeD.x, edgeD.y));
    col = mix(col, overlay(col, pinkLaser), uFoil * 0.30);
    col += pinkLaser * (sweep * 0.30 + clamp(grid, 0.0, 1.0) * 0.12 + rim * 0.35) * uFoil;
  } else if (uCraftMode < 4.5) {
    // AR (Art Rare): Soft flat full-art iridescent rainbow sheen (no rough texture)
    vec3 foil = spectrum(w * 0.85);
    col = mix(col, overlay(col, foil), uFoil * 0.22);
    col += foil * sweep * uFoil * 0.24;
  } else if (uCraftMode < 5.5) {
    // SR (Super Rare): Authentic concentric PTCG fingerprint relief engraving + foil
    vec3 foil = spectrum(w * 0.8 + relief * 0.14);
    col = mix(col, overlay(col, foil), uFoil * (0.20 + relief * 0.15));
    col += foil * sweep * uFoil * (0.22 + relief * 0.22);
  } else if (uCraftMode < 6.5) {
    // S / SSR (Shiny): Icy silver-cyan starry crystal shimmer + fine relief
    vec3 icy = mix(vec3(0.70, 0.92, 1.0), vec3(0.95, 0.72, 1.0), w);
    col = mix(col, overlay(col, icy), uFoil * 0.28);
    col += icy * sweep * uFoil * (0.26 + relief * 0.15);
    col += vec3(0.88, 0.97, 1.0) * star(uv * 1.1) * uFoil * 0.75;
  } else if (uCraftMode < 7.5) {
    // SAR (Special Art Rare): Multi-band prism + fingerprint relief + Voronoi diamond sparkles
    vec3 foil = spectrum(w * 0.85 + noise(uv * 6.0) * 0.15);
    col = mix(col, overlay(col, foil), uFoil * (0.24 + relief * 0.14));
    col += foil * sweep * uFoil * (0.28 + relief * 0.22);
    col += vec3(0.82, 0.92, 1.0) * star(uv) * uFoil * 0.72;
  } else {
    // UR (Ultra Rare / Hyper Rare): Molten brushed gold & obsidian engraved relief
    vec3 gold = mix(vec3(0.92, 0.66, 0.15), vec3(1.0, 0.96, 0.72), w);
    col = mix(col, overlay(col, gold), uFoil * (0.34 + relief * 0.14));
    col += gold * sweep * uFoil * (0.36 + relief * 0.25);
    col += vec3(1.0, 0.90, 0.52) * star(uv) * uFoil * 0.70;
  }

  // --- 2. Transverse Finish Overlay (Mirror / Poké Ball / Master Ball SDF!) ---
  if (uFinishMode > 0.5 && uFinishMode < 1.5) {
    // Reverse Mirror Metallic
    vec3 silver = mix(vec3(0.82, 0.88, 0.95), vec3(1.0), sweep);
    col = mix(col, overlay(col, silver), 0.24);
    col += silver * sweep * 0.22;
  } else if (uFinishMode > 1.5 && uFinishMode < 2.5) {
    // Real SDF Poké Ball Holographic Watermark!
    vec2 wm = ballWatermark(uv, false);
    float lightMask = 0.35 + 0.65 * pow(max(0.0, sin((uv.x * 0.9 + uv.y * 0.4 + uView.x * 2.1 + uView.y * 1.2) * 6.283)), 2.0);
    vec3 ballCol = mix(vec3(0.92, 0.96, 1.0), spectrum(w + uv.y * 0.6), 0.55);
    col += ballCol * wm.x * lightMask * 0.52;
    col += spectrum(w) * sweep * 0.14;
  } else if (uFinishMode > 2.5) {
    // Real SDF Master Ball (M + Side Domes) Iridescent Purple-Gold Holographic Watermark!
    vec2 wm = ballWatermark(uv, true);
    float lightMask = 0.45 + 0.55 * pow(max(0.0, sin((uv.x * 0.85 - uv.y * 0.45 + uView.x * 2.2 + uView.y * 1.3) * 6.283)), 2.0);
    vec3 mbPurple = mix(vec3(0.86, 0.38, 1.0), spectrum(w + 0.3), 0.5);
    vec3 mbGold = vec3(1.0, 0.88, 0.35);
    col = mix(col, overlay(col, mbPurple), 0.20);
    col += mbPurple * wm.x * lightMask * 0.62;
    col += mbGold * wm.y * (0.65 + 0.35 * lightMask) * 0.78;
    col += vec3(0.96, 0.72, 1.0) * star(uv * 1.15) * 0.62;
  }

  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const EDGE_FRAGMENT =
  SHARED_GLSL +
  `
uniform float uCraftMode;
uniform float uFinishMode;
void main() {
  // Collector-grade edge differentiation (gray matte vs silver vs pink ACE vs purple MasterBall vs RGB SAR vs Gold UR!)
  float w = wave(vUv);
  vec3 edgeCol = vec3(0.76, 0.78, 0.80); // C/U plain matte cardstock edge
  if (uFinishMode > 2.5) {
    edgeCol = mix(vec3(0.86, 0.34, 1.0), vec3(1.0, 0.86, 0.35), w); // Master Ball purple-gold edge
  } else if (uCraftMode > 7.5) {
    edgeCol = mix(vec3(0.92, 0.68, 0.14), vec3(1.0, 0.96, 0.68), w); // UR molten gold edge
  } else if (uCraftMode > 6.5) {
    edgeCol = spectrum(w * 1.15 + vUv.y * 0.6); // SAR RGB rainbow edge
  } else if (uCraftMode > 5.5) {
    edgeCol = mix(vec3(0.68, 0.94, 1.0), vec3(0.96, 0.70, 1.0), w); // S/SSR icy shiny edge
  } else if (uCraftMode > 4.5) {
    edgeCol = mix(vec3(0.66, 0.48, 0.98), vec3(0.68, 0.88, 1.0), w); // SR violet-silver edge
  } else if (uCraftMode > 3.5) {
    edgeCol = mix(vec3(0.32, 0.92, 0.78), vec3(0.85, 0.98, 0.95), w); // AR emerald-pearl edge
  } else if (uCraftMode > 2.5) {
    edgeCol = mix(vec3(1.0, 0.16, 0.58), vec3(1.0, 0.72, 0.9), w); // ACE hot-pink edge
  } else if (uCraftMode > 1.5) {
    edgeCol = mix(vec3(0.75, 0.84, 1.0), vec3(0.98, 0.99, 1.0), w); // RR bright silver-indigo edge
  } else if (uCraftMode > 0.5 || uFinishMode > 0.5) {
    edgeCol = mix(vec3(0.78, 0.82, 0.88), vec3(0.94, 0.97, 1.0), w); // R / Pokeball / Mirror silver edge
  }
  gl_FragColor = vec4(edgeCol * 0.92 + 0.06, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const BACK_FRAGMENT =
  SHARED_GLSL +
  `
uniform sampler2D tBack;
uniform float uCraftMode;
uniform float uFinishMode;
void main() {
  vec2 uv = vUv;
  vec3 art = texture2D(tBack, uv).rgb;
  vec3 col = art;

  float w = wave(uv);
  float sweep = pow(max(0.0, sin((uv.x * 0.78 - uv.y * 0.42 + uView.x * 1.9 + uView.y * 1.1) * 6.283)), 10.0);
  float relief = reliefEngraving(uv);
  vec2 edgeD = abs(uv - 0.5);
  float borderMask = smoothstep(0.415, 0.475, max(edgeD.x, edgeD.y));
  float outerRim = smoothstep(0.455, 0.492, max(edgeD.x, edgeD.y));

  // --- 1. Rarity-Differentiated Card Back Craftsmanship ---
  if (uCraftMode < 0.5 && uFinishMode < 0.5) {
    // C / U Normal: pure matte paper stock back, ZERO holo rim!
    float pg = (noise(uv * 160.0) - 0.5) * 0.022;
    float sd = 0.94 + 0.07 * clamp(dot(normalize(uView), vec3(0.0, 0.25, 1.0)), 0.0, 1.0);
    col = art * sd + vec3(pg);
  } else if (uCraftMode < 1.5) {
    // R: subtle silver-blue border sheen
    col += vec3(0.62, 0.82, 1.0) * (borderMask * 0.22 + sweep * 0.14);
  } else if (uCraftMode < 2.5) {
    // RR (ex): bright silver-indigo metallic border & subtle diagonal star gloss
    vec3 rimCol = mix(vec3(0.72, 0.82, 1.0), vec3(1.0), w);
    col += rimCol * (borderMask * 0.42 + outerRim * 0.35 + sweep * 0.18) * max(uFoil, 0.65);
  } else if (uCraftMode < 3.5) {
    // ACE SPEC: unmistakable glowing hot-pink magenta border on back!
    vec3 pink = mix(vec3(1.0, 0.15, 0.58), vec3(1.0, 0.68, 0.92), w);
    col = mix(col, overlay(col, pink), borderMask * 0.55);
    col += pink * (borderMask * 0.58 + outerRim * 0.45 + sweep * 0.22);
  } else if (uCraftMode < 4.5) {
    // AR: luminous emerald-pearl flat holo rim
    vec3 pearl = mix(vec3(0.28, 0.92, 0.78), spectrum(w), 0.45);
    col += pearl * (borderMask * 0.46 + outerRim * 0.32 + sweep * 0.20);
  } else if (uCraftMode < 5.5) {
    // SR: full-back concentric embossed relief + violet-silver metallic rim
    vec3 srRim = mix(vec3(0.68, 0.42, 1.0), spectrum(w), 0.45);
    col = mix(col, overlay(col, srRim), (0.12 + relief * 0.12) * max(uFoil, 0.65));
    col += srRim * (borderMask * 0.52 + outerRim * 0.4 + sweep * (0.16 + relief * 0.16));
  } else if (uCraftMode < 6.5) {
    // S / SSR: icy silver-cyan crystal embossed back + starburst rim
    vec3 icy = mix(vec3(0.70, 0.95, 1.0), vec3(0.96, 0.72, 1.0), w);
    col = mix(col, overlay(col, icy), (0.14 + relief * 0.12) * max(uFoil, 0.7));
    col += icy * (borderMask * 0.56 + outerRim * 0.42 + sweep * 0.22);
    col += vec3(0.9, 0.97, 1.0) * star(uv) * 0.45;
  } else if (uCraftMode < 7.5) {
    // SAR: ICONIC RGB RAINBOW PRISM RIM + embossed relief + diamond glitter!
    vec3 rgb = spectrum(w * 1.1 + uv.y * 0.55 + uv.x * 0.35);
    col = mix(col, overlay(col, rgb), (0.16 + relief * 0.14) * max(uFoil, 0.75));
    col += rgb * (borderMask * 0.68 + outerRim * 0.58 + sweep * (0.22 + relief * 0.20));
    col += vec3(0.86, 0.94, 1.0) * star(uv) * 0.55;
  } else {
    // UR: ICONIC MOLTEN GOLD BORDER + gold-embossed back relief + gold sparkles!
    vec3 gold = mix(vec3(0.95, 0.68, 0.14), vec3(1.0, 0.97, 0.72), w);
    col = mix(col, overlay(col, gold), (0.20 + relief * 0.16) * max(uFoil, 0.8));
    col += gold * (borderMask * 0.78 + outerRim * 0.68 + sweep * (0.28 + relief * 0.24));
    col += vec3(1.0, 0.90, 0.50) * star(uv) * 0.60;
  }

  // --- 2. Transverse Ball Watermark Craftsmanship on Back ---
  if (uFinishMode > 1.5 && uFinishMode < 2.5) {
    vec2 wm = ballWatermark(uv, false);
    float lm = 0.35 + 0.65 * pow(max(0.0, sin((uv.x * 0.9 + uv.y * 0.4 + uView.x * 2.1) * 6.283)), 2.0);
    col += vec3(0.92, 0.96, 1.0) * (wm.x * lm * 0.38 + outerRim * 0.32);
  } else if (uFinishMode > 2.5) {
    vec2 wm = ballWatermark(uv, true);
    float lm = 0.45 + 0.55 * pow(max(0.0, sin((uv.x * 0.85 - uv.y * 0.45 + uView.x * 2.2) * 6.283)), 2.0);
    vec3 mbPurple = mix(vec3(0.86, 0.36, 1.0), spectrum(w + 0.3), 0.45);
    col += mbPurple * (wm.x * lm * 0.48 + borderMask * 0.58 + outerRim * 0.52);
    col += vec3(1.0, 0.88, 0.35) * wm.y * 0.68;
    col += vec3(0.96, 0.74, 1.0) * star(uv) * 0.50;
  }

  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function getCraftMode(rarity: Rarity): number {
  switch (rarity) {
    case 'C':
    case 'U':
      return 0;
    case 'R':
      return 1;
    case 'RR':
      return 2;
    case 'ACE':
      return 3;
    case 'AR':
      return 4;
    case 'SR':
      return 5;
    case 'S':
    case 'SSR':
      return 6;
    case 'SAR':
      return 7;
    case 'UR':
      return 8;
  }
}

function getFinishMode(finish: Finish): number {
  if (finish === 'mirror') return 1;
  if (finish === 'pokeball') return 2;
  if (finish === 'masterball') return 3;
  return 0;
}

function isExStyleCard(card: CardTemplate): boolean {
  return (
    ['RR', 'SR', 'SSR', 'SAR', 'UR'].includes(card.rarity) ||
    /\bex\b/i.test(card.zhName) ||
    /\bex\b/i.test(card.enName)
  );
}

/**
 * Physically realistic wafer-thin trading card geometry (~0.35mm equivalent proportion:
 * W=5.4, H=8.1, total thickness = 0.034 => ~0.63% of card width, zero chunky slab feel!).
 */
function createWaferThinCardMesh(
  frontMat: THREE.Material,
  backMat: THREE.Material,
  edgeMat: THREE.Material,
  geometriesToDispose: THREE.BufferGeometry[]
): THREE.Group {
  const W = 5.4;
  const H = 8.1;
  const R = 0.26;
  const D = 0.024;
  const BEVEL = 0.005;

  const shape = new THREE.Shape();
  const x = -W / 2;
  const y = -H / 2;
  shape.moveTo(x + R, y);
  shape.lineTo(x + W - R, y);
  shape.quadraticCurveTo(x + W, y, x + W, y + R);
  shape.lineTo(x + W, y + H - R);
  shape.quadraticCurveTo(x + W, y + H, x + W - R, y + H);
  shape.lineTo(x + R, y + H);
  shape.quadraticCurveTo(x, y + H, x, y + H - R);
  shape.lineTo(x, y + R);
  shape.quadraticCurveTo(x, y, x + R, y);

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: D,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -D / 2);

  const faceGeo = new THREE.ShapeGeometry(shape, 28);
  const pos = faceGeo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + W / 2) / W;
    uvs[i * 2 + 1] = (pos.getY(i) + H / 2) / H;
  }
  faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometriesToDispose.push(bodyGeo, faceGeo);

  const group = new THREE.Group();
  const bodyMesh = new THREE.Mesh(bodyGeo, edgeMat);
  const frontMesh = new THREE.Mesh(faceGeo, frontMat);
  frontMesh.position.z = D / 2 + BEVEL + 0.0015;

  const backMesh = new THREE.Mesh(faceGeo, backMat);
  backMesh.position.z = -(D / 2 + BEVEL + 0.0015);
  backMesh.rotation.y = Math.PI;

  group.add(bodyMesh, frontMesh, backMesh);
  return group;
}

/**
 * Creates a collectible PSA/BGS-style crystal acrylic 3D grading slab around a graded card.
 */
function createGradingSlabGroup(
  card: CardTemplate,
  grade: GradeRank,
  geometriesToDispose: THREE.BufferGeometry[],
  materialsToDispose: THREE.Material[],
  texturesToDispose: THREE.Texture[]
): THREE.Group {
  const slabGroup = new THREE.Group();
  const SW = 6.18;
  const SH = 10.1;
  const SD = 0.28;
  const offsetY = 0.56; // Extra room at top for grading label plaque

  // Outer crystal acrylic shell (subtle glass tint + glowing beveled edge lines)
  const shellGeo = new THREE.BoxGeometry(SW, SH, SD);
  const edgeLinesGeo = new THREE.EdgesGeometry(shellGeo);
  geometriesToDispose.push(shellGeo, edgeLinesGeo);

  const isBL = grade === '10BL';
  const is10 = grade === '10';
  const is9 = grade === '9';

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: isBL ? 0xfff3c4 : 0xe2f1ff,
    transparent: true,
    opacity: 0.14,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
  });
  const rimMat = new THREE.LineBasicMaterial({
    color: isBL ? 0xfbbf24 : is10 ? 0xfde047 : is9 ? 0x34d399 : 0x94a3b8,
    transparent: true,
    opacity: isBL ? 0.92 : 0.65,
  });
  materialsToDispose.push(shellMat, rimMat);

  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.position.y = offsetY;
  shellMesh.renderOrder = 3;
  const rimMesh = new THREE.LineSegments(edgeLinesGeo, rimMat);
  rimMesh.position.y = offsetY;
  slabGroup.add(shellMesh, rimMesh);

  // Inner recessed card-well bezel frame
  const wellBox = new THREE.BoxGeometry(5.54, 8.24, 0.08);
  const wellGeo = new THREE.EdgesGeometry(wellBox);
  wellBox.dispose();
  geometriesToDispose.push(wellGeo);
  const wellLines = new THREE.LineSegments(wellGeo, rimMat);
  slabGroup.add(wellLines);

  // Top Grading Label Plaque (front + back)
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (isBL) {
    const g = ctx.createLinearGradient(0, 0, 1024, 256);
    g.addColorStop(0, '#09090b');
    g.addColorStop(0.5, '#1c1607');
    g.addColorStop(1, '#09090b');
    ctx.fillStyle = g;
  } else if (is10) {
    const g = ctx.createLinearGradient(0, 0, 1024, 256);
    g.addColorStop(0, '#78350f');
    g.addColorStop(0.5, '#d97706');
    g.addColorStop(1, '#92400e');
    ctx.fillStyle = g;
  } else if (is9) {
    ctx.fillStyle = '#064e3b';
  } else {
    ctx.fillStyle = '#1e293b';
  }
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = isBL ? '#fbbf24' : is10 ? '#fef08a' : is9 ? '#34d399' : '#94a3b8';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 236);

  ctx.fillStyle = isBL ? '#fde68a' : '#f8fafc';
  ctx.font = '800 32px Inter, Arial, sans-serif';
  ctx.fillText('EMERALD GRADING AUTHORITY · EGA', 42, 66);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 50px "Microsoft YaHei", Inter, sans-serif';
  ctx.fillText(card.zhName.slice(0, 14), 42, 140);

  ctx.fillStyle = isBL ? '#fbbf24' : '#cbd5e1';
  ctx.font = '700 28px monospace';
  ctx.fillText(`${card.setId} · #${String(card.dexId).padStart(3, '0')} · ${card.rarity} · ${card.cardNumber}`, 42, 206);

  // Right-side score badge box
  ctx.fillStyle = isBL ? '#fbbf24' : is10 ? '#fef08a' : is9 ? '#34d399' : '#e2e8f0';
  ctx.fillRect(770, 28, 220, 200);
  ctx.fillStyle = '#09090b';
  ctx.textAlign = 'center';
  ctx.font = '900 26px Inter, sans-serif';
  ctx.fillText(isBL ? 'BLACK LABEL' : is10 ? 'GEM MINT' : is9 ? 'MINT' : 'NEAR MINT', 880, 76);
  ctx.font = '900 94px Inter, sans-serif';
  ctx.fillText(isBL ? '10' : grade, 880, 178);
  if (isBL) {
    ctx.font = '800 22px Inter, sans-serif';
    ctx.fillText('★ PRISTINE ★', 880, 214);
  }

  const labelTex = new THREE.CanvasTexture(canvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.anisotropy = 8;
  texturesToDispose.push(labelTex);

  // Back Plaque: Authentic EGA Verification Barcode & Serial Number (prevents mirrored text on flip!)
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 1024;
  backCanvas.height = 256;
  const bctx = backCanvas.getContext('2d')!;
  bctx.fillStyle = isBL ? '#09090b' : '#0f172a';
  bctx.fillRect(0, 0, 1024, 256);
  bctx.strokeStyle = isBL ? '#fbbf24' : is10 ? '#fef08a' : is9 ? '#34d399' : '#64748b';
  bctx.lineWidth = 8;
  bctx.strokeRect(10, 10, 1004, 236);

  bctx.fillStyle = isBL ? '#fde68a' : '#e2e8f0';
  bctx.font = '800 28px Inter, Arial, sans-serif';
  bctx.fillText('EGA CERTIFIED AUTHENTIC · TAMPER-EVIDENT SONIC SEAL', 44, 66);

  const serial = `CERT #EGA-${String(card.dexId).padStart(3, '0')}-${card.setId.replace('-', '')}-${grade}`;
  bctx.fillStyle = '#94a3b8';
  bctx.font = '700 26px monospace';
  bctx.fillText(serial, 44, 114);

  // Procedural crisp barcode bars on back plaque
  let bx = 44;
  for (let i = 0; i < 64; i++) {
    const bw = ((i * 7 + card.dexId) % 3 === 0 ? 7 : 3);
    if ((i + card.dexId) % 2 === 0 || i % 5 === 0) {
      bctx.fillStyle = isBL ? '#fde68a' : '#f8fafc';
      bctx.fillRect(bx, 140, bw, 74);
    }
    bx += bw + 4;
  }

  // Right seal emblem on back plaque
  bctx.strokeStyle = isBL ? '#fbbf24' : '#34d399';
  bctx.lineWidth = 4;
  bctx.beginPath();
  bctx.arc(890, 134, 62, 0, Math.PI * 2);
  bctx.stroke();
  bctx.fillStyle = isBL ? '#fbbf24' : '#34d399';
  bctx.textAlign = 'center';
  bctx.font = '900 32px Inter, sans-serif';
  bctx.fillText('EGA', 890, 132);
  bctx.font = '700 20px monospace';
  bctx.fillText(grade, 890, 162);

  const backLabelTex = new THREE.CanvasTexture(backCanvas);
  backLabelTex.colorSpace = THREE.SRGBColorSpace;
  backLabelTex.anisotropy = 8;
  texturesToDispose.push(backLabelTex);

  const labelGeo = new THREE.PlaneGeometry(5.38, 1.32);
  const frontLabelMat = new THREE.MeshBasicMaterial({ map: labelTex, side: THREE.FrontSide });
  const backLabelMat = new THREE.MeshBasicMaterial({ map: backLabelTex, side: THREE.FrontSide });
  geometriesToDispose.push(labelGeo);
  materialsToDispose.push(frontLabelMat, backLabelMat);

  const labelFront = new THREE.Mesh(labelGeo, frontLabelMat);
  labelFront.position.set(0, 4.86, 0.03);
  const labelBack = new THREE.Mesh(labelGeo, backLabelMat);
  labelBack.position.set(0, 4.86, -0.03);
  labelBack.rotation.y = Math.PI;
  slabGroup.add(labelFront, labelBack);

  return slabGroup;
}

export const HoloCard3DViewer: React.FC<Props> = ({ card, finish = 'normal', grade = 'NONE', onClose }) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLImageElement>(null);

  const holo = card.holoStudio;
  const isMultiLayer = Boolean(holo);
  const isEx = isExStyleCard(card);
  const craftMode = getCraftMode(card.rarity);
  const finishMode = getFinishMode(finish);

  const defaultFoil =
    holo?.parameters.foil ??
    (craftMode === 0 && finishMode === 0 ? 0.0 : craftMode >= 7 ? 0.96 : craftMode >= 5 ? 0.85 : 0.72);

  const [foil, setFoil] = useState(defaultFoil);
  const [scale, setScale] = useState(holo?.parameters.subjectScale ?? 1.05);
  const [depth, setDepth] = useState(holo?.parameters.subjectDepth ?? 0.42);
  const [bgDepth, setBgDepth] = useState(holo?.parameters.backgroundDepth ?? -0.25);
  const [autoMode, setAutoMode] = useState<'off' | 'float' | 'spin360'>('float');
  const [exBackdropOn, setExBackdropOn] = useState(isEx);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const exBackdropRef = useRef(exBackdropOn);
  useEffect(() => {
    exBackdropRef.current = exBackdropOn;
  }, [exBackdropOn]);

  // Full-screen EX background projection image URL
  const exBackdropUrl = holo
    ? `${holo.basePath}/assets/background.webp`
    : tcgdexImg(card.image, 'high');

  const ctrlRef = useRef<{
    uniforms?: Record<string, THREE.IUniform>;
    setAutoMode?: (m: 'off' | 'float' | 'spin360') => void;
    flip180?: () => void;
    reset?: () => void;
    savePng?: () => void;
  }>({});

  useEffect(() => {
    const u = ctrlRef.current.uniforms;
    if (!u) return;
    u.uFoil.value = foil;
    u.uScale.value = scale;
    u.uDepth.value = depth;
    u.uBgDepth.value = bgDepth;
  }, [foil, scale, depth, bgDepth]);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    let disposed = false;
    let animId = 0;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 100);
    camera.position.set(0, 0, 17.5);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setErrorMsg('当前浏览器环境暂不支持 WebGL 3D 渲染（已切换为 2D 卡面预览）');
      setLoading(false);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(720, 1000), 0.16, 0.35, 1.0);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    // Subtle studio lighting so the optional 3D acrylic grading slab catches crisp reflections
    const slabAmb = new THREE.AmbientLight(0xffffff, 1.3);
    const slabDir = new THREE.DirectionalLight(0xffffff, 2.0);
    slabDir.position.set(5, 8, 9);
    scene.add(slabAmb, slabDir);

    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const texturesToDispose: THREE.Texture[] = [];

    let root: THREE.Group | null = null;
    let curAutoMode: 'off' | 'float' | 'spin360' = 'float';
    let dragging = false;
    let targetX = 0.04;
    let targetY = -0.18;
    let targetZoom = grade !== 'NONE' ? 0.88 : 1;
    let rotX = targetX;
    let rotY = targetY;
    let lastPos = { x: 0, y: 0 };
    let lastTime = performance.now();
    let elapsed = 0;
    const invMatrix = new THREE.Matrix4();

    const uniforms: Record<string, THREE.IUniform> = {
      tBack: { value: null },
      uTime: { value: 0 },
      uView: { value: new THREE.Vector3(0, 0, 1) },
      uFoil: { value: foil },
      uScale: { value: scale },
      uDepth: { value: depth },
      uBgDepth: { value: bgDepth },
      uSafeScale: { value: holo?.safeArea.scale ?? 1.0 },
      uSafeOffset: { value: new THREE.Vector2(...(holo?.safeArea.offset ?? [0, 0])) },
      uCraftMode: { value: craftMode },
      uFinishMode: { value: finishMode },
    };
    ctrlRef.current.uniforms = uniforms;

    const resize = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.position.z = 17.5 / targetZoom;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const loadTextures = async () => {
      try {
        const tBack = await loader.loadAsync(CARD_BACK_IMAGE);
        if (disposed) {
          tBack.dispose();
          return;
        }
        tBack.colorSpace = THREE.NoColorSpace;
        tBack.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
        texturesToDispose.push(tBack);
        uniforms.tBack.value = tBack;

        let frontMat: THREE.ShaderMaterial;
        if (holo) {
          const [tSubject, tBackground, tText, tLine] = await Promise.all([
            loader.loadAsync(`${holo.basePath}/assets/subject.webp`),
            loader.loadAsync(`${holo.basePath}/assets/background.webp`),
            loader.loadAsync(`${holo.basePath}/assets/text.webp`),
            loader.loadAsync(`${holo.basePath}/assets/lineart.webp`),
          ]);
          if (disposed) {
            tSubject.dispose();
            tBackground.dispose();
            tText.dispose();
            tLine.dispose();
            return;
          }
          [tSubject, tBackground, tText, tLine].forEach((t) => {
            t.colorSpace = THREE.NoColorSpace;
            t.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
            texturesToDispose.push(t);
          });
          uniforms.tSubject = { value: tSubject };
          uniforms.tBackground = { value: tBackground };
          uniforms.tText = { value: tText };
          uniforms.tLine = { value: tLine };
          frontMat = new THREE.ShaderMaterial({
            uniforms,
            vertexShader: VERTEX_SHADER,
            fragmentShader: MULTI_LAYER_FRAGMENT,
            side: THREE.FrontSide,
          });
        } else {
          const tCard = await loader.loadAsync(tcgdexImg(card.image, 'high'));
          if (disposed) {
            tCard.dispose();
            return;
          }
          tCard.colorSpace = THREE.NoColorSpace;
          tCard.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
          texturesToDispose.push(tCard);
          uniforms.tCard = { value: tCard };
          frontMat = new THREE.ShaderMaterial({
            uniforms,
            vertexShader: VERTEX_SHADER,
            fragmentShader: SINGLE_LAYER_FRAGMENT,
            side: THREE.FrontSide,
          });
        }

        const edgeMat = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: VERTEX_SHADER,
          fragmentShader: EDGE_FRAGMENT,
        });
        const backMat = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: VERTEX_SHADER,
          fragmentShader: BACK_FRAGMENT,
          side: THREE.FrontSide,
        });
        materialsToDispose.push(frontMat, edgeMat, backMat);

        root = createWaferThinCardMesh(frontMat, backMat, edgeMat, geometriesToDispose);
        if (grade !== 'NONE') {
          const slab = createGradingSlabGroup(
            card,
            grade,
            geometriesToDispose,
            materialsToDispose,
            texturesToDispose
          );
          root.add(slab);
          root.position.y = -0.35;
        }
        scene.add(root);
        resize();
        setLoading(false);

        const animate = (now: number) => {
          if (disposed) return;
          animId = requestAnimationFrame(animate);
          const dt = Math.min((now - lastTime) / 1000, 0.1) || 0;
          lastTime = now;
          elapsed += dt;

          if (!dragging) {
            if (curAutoMode === 'spin360') {
              targetY += dt * 1.15;
              targetX = Math.sin(elapsed * 0.7) * 0.16;
            } else if (curAutoMode === 'float') {
              targetY = Math.sin(elapsed * 0.72) * 0.42;
              targetX = Math.sin(elapsed * 0.94) * 0.14;
            }
          }

          const ease = 1 - Math.exp(-dt * 10);
          rotX += (targetX - rotX) * ease;
          rotY += (targetY - rotY) * ease;

          if (root) {
            root.rotation.order = 'YXZ';
            root.rotation.set(rotX, rotY, 0);
            root.updateMatrixWorld(true);
            invMatrix.copy(root.matrixWorld).invert();
            uniforms.uView.value
              .copy(camera.position)
              .applyMatrix4(invMatrix)
              .normalize();
          }

          // Smooth inverse parallax shift on full-screen EX projected backdrop!
          if (backdropRef.current && exBackdropRef.current) {
            const px = Math.sin(rotY) * -28;
            const py = Math.sin(rotX) * -22;
            backdropRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.16)`;
          }

          uniforms.uTime.value = elapsed;

          if (exBackdropRef.current) {
            // Render with crisp transparent alpha over the full-screen projected EX artwork!
            renderer.setClearColor(0x000000, 0);
            renderer.clear();
            renderer.render(scene, camera);
          } else {
            // Studio flat white mode with full UnrealBloomPass
            renderer.setClearColor(0xffffff, 1);
            composer.render();
          }
        };
        animId = requestAnimationFrame(animate);
      } catch (e) {
        if (!disposed) {
          setErrorMsg(e instanceof Error ? e.message : '卡面纹理加载失败');
          setLoading(false);
        }
      }
    };

    loadTextures();

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      curAutoMode = 'off';
      setAutoMode('off');
      lastPos = { x: e.clientX, y: e.clientY };
      container.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetY += (e.clientX - lastPos.x) * 0.011;
      targetX += (e.clientY - lastPos.y) * 0.011;
      lastPos = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetZoom = THREE.MathUtils.clamp(targetZoom - e.deltaY * 0.001, 0.72, 1.45);
      resize();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') { curAutoMode = 'off'; setAutoMode('off'); targetY -= 0.25; }
      if (e.key === 'ArrowRight') { curAutoMode = 'off'; setAutoMode('off'); targetY += 0.25; }
      if (e.key === 'ArrowUp') { curAutoMode = 'off'; setAutoMode('off'); targetX -= 0.22; }
      if (e.key === 'ArrowDown') { curAutoMode = 'off'; setAutoMode('off'); targetX += 0.22; }
    };

    container.addEventListener('pointerdown', onDown);
    container.addEventListener('pointermove', onMove);
    container.addEventListener('pointerup', onUp);
    container.addEventListener('pointercancel', onUp);
    container.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    ctrlRef.current.setAutoMode = (m) => {
      curAutoMode = m;
      setAutoMode(m);
    };
    ctrlRef.current.flip180 = () => {
      curAutoMode = 'off';
      setAutoMode('off');
      targetY += Math.PI;
    };
    ctrlRef.current.reset = () => {
      curAutoMode = 'off';
      setAutoMode('off');
      targetX = 0.04;
      targetY = -0.18;
      targetZoom = 1;
      resize();
    };
    ctrlRef.current.savePng = () => {
      if (exBackdropRef.current) {
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.render(scene, camera);
      } else {
        renderer.setClearColor(0xffffff, 1);
        composer.render();
      }
      const a = document.createElement('a');
      a.download = `${holo?.slug ?? card.id}-holographic.png`;
      a.href = renderer.domElement.toDataURL('image/png');
      a.click();
    };

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      ro.disconnect();
      container.removeEventListener('pointerdown', onDown);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerup', onUp);
      container.removeEventListener('pointercancel', onUp);
      container.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      texturesToDispose.forEach((t) => t.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      geometriesToDispose.forEach((g) => g.dispose());
      bloomPass.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, [card.id, finish, grade]);

  const darkTheme = exBackdropOn;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`360度全息鉴赏 ${holo?.title ?? card.zhName}`}
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden transition-colors duration-300 ${
        darkTheme ? 'bg-slate-950 text-white' : 'bg-white text-neutral-950'
      }`}
      style={{
        fontFamily: 'Inter, system-ui, sans-serif',
        paddingTop: 'var(--safe-zone-y)',
        paddingBottom: 'var(--safe-zone-y)',
      }}
    >
      {/* FULL-SCREEN PROJECTED EX CARD BACKGROUND LAYER */}
      {exBackdropOn && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img
            ref={backdropRef}
            src={exBackdropUrl}
            alt=""
            className="h-full w-full object-cover transition-transform duration-100 ease-out"
            style={{
              transform: 'scale(1.16)',
              filter: holo ? 'blur(10px) saturate(1.25) brightness(0.62)' : 'blur(22px) saturate(1.45) brightness(0.54)',
            }}
          />
          {/* Atmospheric theater vignette + chromatic rim aura */}
          <div
            className="absolute inset-0"
            style={{
              background:
                card.rarity === 'UR'
                  ? 'radial-gradient(circle at 50% 50%, rgba(251,191,36,0.12) 0%, rgba(10,8,4,0.68) 65%, rgba(4,4,6,0.92) 100%)'
                  : card.rarity === 'SAR'
                  ? 'radial-gradient(circle at 50% 50%, rgba(52,211,153,0.14) 0%, rgba(8,14,26,0.62) 65%, rgba(2,6,18,0.92) 100%)'
                  : 'radial-gradient(circle at 50% 50%, rgba(56,189,248,0.14) 0%, rgba(9,13,26,0.64) 65%, rgba(2,6,18,0.92) 100%)',
            }}
          />
        </div>
      )}

      {/* Header */}
      <header
        className={`hud-safe-x relative z-10 flex flex-wrap items-center justify-between gap-4 py-4 ${
          darkTheme ? 'bg-gradient-to-b from-slate-950/85 to-transparent' : ''
        }`}
      >
        <div>
          <div
            className={`text-xs font-bold tracking-[0.18em] ${
              darkTheme ? 'hud-text-shadow text-emerald-300' : 'text-neutral-600'
            }`}
          >
            HOLO CARD STUDIO · 360° FREE ORBIT · {RARITY_LABELS[card.rarity]}
            {finish !== 'normal' ? ` · ${FINISH_LABELS[finish]}` : ''}
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <h2 className={`text-xl font-extrabold tracking-tight ${darkTheme ? 'hud-text-shadow' : ''}`}>
              {holo?.title ?? card.zhName}
            </h2>
            <span className={`text-xs font-semibold ${darkTheme ? 'hud-text-shadow text-slate-200' : 'text-neutral-600'}`}>
              {holo?.subtitle ?? `${card.setId} · ${card.cardNumber}`}
              {grade !== 'NONE' ? ` · GRADE ${grade}` : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold tracking-wider">
          {isEx && (
            <button
              type="button"
              onClick={() => setExBackdropOn((v) => !v)}
              className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 transition ${
                exBackdropOn
                  ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                  : 'border border-neutral-300 text-neutral-800 hover:bg-neutral-100'
              }`}
            >
              EX 全屏投射：{exBackdropOn ? 'ON' : 'OFF'}
            </button>
          )}
          <button
            type="button"
            onClick={() => ctrlRef.current.setAutoMode?.(autoMode === 'spin360' ? 'off' : 'spin360')}
            className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 transition ${
              autoMode === 'spin360'
                ? darkTheme
                  ? 'bg-white text-slate-950'
                  : 'bg-neutral-950 text-white'
                : darkTheme
                ? 'bg-slate-900/70 text-slate-100 hover:text-emerald-300'
                : 'text-neutral-900 hover:bg-neutral-100 hover:text-emerald-700'
            }`}
          >
            {autoMode === 'spin360' ? '360° SPINNING' : '360° SPIN'}
          </button>
          <button
            type="button"
            onClick={() => ctrlRef.current.setAutoMode?.(autoMode === 'float' ? 'off' : 'float')}
            className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 transition ${
              autoMode === 'float'
                ? darkTheme
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                  : 'bg-emerald-100 text-emerald-800'
                : darkTheme
                ? 'bg-slate-900/70 text-slate-100 hover:text-emerald-300'
                : 'text-neutral-900 hover:bg-neutral-100 hover:text-emerald-700'
            }`}
          >
            FLOAT
          </button>
          <button
            type="button"
            onClick={() => ctrlRef.current.flip180?.()}
            className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 transition ${
              darkTheme
                ? 'bg-slate-900/70 text-slate-100 hover:text-emerald-300'
                : 'text-neutral-900 hover:bg-neutral-100 hover:text-emerald-700'
            }`}
          >
            FLIP 180°
          </button>
          <button
            type="button"
            onClick={() => ctrlRef.current.reset?.()}
            className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 transition ${
              darkTheme
                ? 'bg-slate-900/70 text-slate-100 hover:text-emerald-300'
                : 'text-neutral-900 hover:bg-neutral-100 hover:text-emerald-700'
            }`}
          >
            RESET
          </button>
          <button
            type="button"
            onClick={() => ctrlRef.current.savePng?.()}
            className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 transition ${
              darkTheme
                ? 'bg-slate-900/70 text-slate-100 hover:text-emerald-300'
                : 'text-neutral-900 hover:bg-neutral-100 hover:text-emerald-700'
            }`}
          >
            SAVE PNG
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[42px] cursor-pointer rounded-xl px-4 py-1.5 font-black transition ${
              darkTheme
                ? 'bg-white text-slate-950 hover:bg-slate-200'
                : 'bg-neutral-950 text-white hover:bg-neutral-800'
            }`}
          >
            关闭返回 (Esc)
          </button>
        </div>
      </header>

      {/* Borderless 3D Card Stage */}
      <div className="relative z-10 flex-1 overflow-hidden">
        <div ref={stageRef} className="h-full w-full cursor-grab active:cursor-grabbing touch-none" />
        {loading && (
          <div
            className={`pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-semibold tracking-widest ${
              darkTheme ? 'text-slate-300' : 'bg-white/80 text-neutral-500'
            }`}
          >
            LOADING 360° HOLOGRAPHIC STAGE...
          </div>
        )}
        {errorMsg && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <img
              src={holo ? `${holo.basePath}/assets/preview.webp` : tcgdexImg(card.image, 'high')}
              alt={card.zhName}
              className="max-h-[65vh] rounded-2xl shadow-2xl ring-2 ring-amber-400/60"
            />
            <div className="rounded-lg bg-slate-900/90 px-3 py-1.5 text-xs text-amber-300">
              {errorMsg}
            </div>
          </div>
        )}
        <div
          className={`pointer-events-none absolute bottom-3 left-6 text-[11px] tracking-wider ${
            darkTheme ? 'text-slate-300/80' : 'text-neutral-400'
          }`}
        >
          真实薄卡切面 · 360° 自由旋转拖拽 · 滚轮缩放 ·{' '}
          {craftMode === 0 && finishMode === 0 ? '哑光纸面工艺' : `${RARITY_LABELS[card.rarity]} 专属全息工艺`}
        </div>
      </div>

      {/* 4 Material & Depth Sliders */}
      <footer
        className={`relative z-10 grid grid-cols-2 gap-x-8 gap-y-3 px-6 py-4 sm:grid-cols-4 ${
          darkTheme ? 'bg-gradient-to-t from-slate-950/85 to-transparent' : ''
        }`}
      >
        <label
          className={`flex flex-col gap-1 text-[11px] font-semibold tracking-wider ${
            darkTheme ? 'text-slate-300' : 'text-neutral-600'
          }`}
        >
          <div className="flex justify-between">
            <span>FOIL 镭射强度</span>
            <span className={`font-mono ${darkTheme ? 'text-white' : 'text-neutral-950'}`}>
              {Math.round(foil * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.4}
            step={0.02}
            value={foil}
            onChange={(e) => setFoil(Number(e.target.value))}
            className={darkTheme ? 'accent-emerald-400' : 'accent-neutral-950'}
          />
        </label>

        <label
          className={`flex flex-col gap-1 text-[11px] font-semibold tracking-wider ${
            darkTheme ? 'text-slate-300' : 'text-neutral-600'
          }`}
        >
          <div className="flex justify-between">
            <span>SCALE 主体缩放</span>
            <span className={`font-mono ${darkTheme ? 'text-white' : 'text-neutral-950'}`}>
              {scale.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={0.9}
            max={1.3}
            step={0.01}
            value={scale}
            disabled={!isMultiLayer}
            onChange={(e) => setScale(Number(e.target.value))}
            className={`${darkTheme ? 'accent-emerald-400' : 'accent-neutral-950'} disabled:opacity-30`}
          />
        </label>

        <label
          className={`flex flex-col gap-1 text-[11px] font-semibold tracking-wider ${
            darkTheme ? 'text-slate-300' : 'text-neutral-600'
          }`}
        >
          <div className="flex justify-between">
            <span>SUBJECT DEPTH 前景景深</span>
            <span className={`font-mono ${darkTheme ? 'text-white' : 'text-neutral-950'}`}>
              {depth.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.02}
            value={depth}
            disabled={!isMultiLayer}
            onChange={(e) => setDepth(Number(e.target.value))}
            className={`${darkTheme ? 'accent-emerald-400' : 'accent-neutral-950'} disabled:opacity-30`}
          />
        </label>

        <label
          className={`flex flex-col gap-1 text-[11px] font-semibold tracking-wider ${
            darkTheme ? 'text-slate-300' : 'text-neutral-600'
          }`}
        >
          <div className="flex justify-between">
            <span>BG DEPTH 背景景深</span>
            <span className={`font-mono ${darkTheme ? 'text-white' : 'text-neutral-950'}`}>
              {bgDepth.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={-0.6}
            max={0.1}
            step={0.02}
            value={bgDepth}
            disabled={!isMultiLayer}
            onChange={(e) => setBgDepth(Number(e.target.value))}
            className={`${darkTheme ? 'accent-emerald-400' : 'accent-neutral-950'} disabled:opacity-30`}
          />
        </label>
      </footer>
    </div>
  );
};

export default HoloCard3DViewer;
