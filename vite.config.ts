import fs from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Strips scraping-only metadata fields from TCGdex pool JSON files at bundle time
 * while preserving all runtime fields required for catalog building, pricing, and save validation.
 */
function slimTcgdexPoolPlugin(): Plugin {
  const stripPokemon = (p: Record<string, unknown>) => ({
    dexId: p.dexId,
    enName: p.enName,
    zhName: p.zhName,
    setId: p.setId,
    baseRarity: p.baseRarity,
    popTier: p.popTier,
    tcgCardId: p.tcgCardId,
    tcgCardName: p.tcgCardName,
    image: p.image,
    altImage: p.altImage,
    exImage: p.exImage,
  });

  const stripMega = (m: Record<string, unknown>) => ({
    dexId: m.dexId,
    formKey: m.formKey,
    enSpecies: m.enSpecies,
    zhName: m.zhName,
    popTier: m.popTier,
    isPrimal: m.isPrimal,
    tcgCardId: m.tcgCardId,
    tcgCardName: m.tcgCardName,
    image: m.image,
    fullArtCardId: m.fullArtCardId,
    fullArtImage: m.fullArtImage,
  });

  return {
    name: 'slim-tcgdex-pool',
    enforce: 'pre',
    load(id) {
      const normalized = id.replace(/\\/g, '/');
      if (normalized.endsWith('/src/data/tcgdex_pool.json')) {
        const raw = JSON.parse(fs.readFileSync(id, 'utf8'));
        const slim = {
          deferred: raw.deferred ?? [],
          pokemon: Array.isArray(raw.pokemon) ? raw.pokemon.map(stripPokemon) : [],
        };
        return JSON.stringify(slim);
      }
      if (normalized.endsWith('/src/data/tcgdex_xy_pool.json')) {
        const raw = JSON.parse(fs.readFileSync(id, 'utf8'));
        const slim = {
          deferred: raw.deferred ?? [],
          kalosPokemon: Array.isArray(raw.kalosPokemon) ? raw.kalosPokemon.map(stripPokemon) : [],
          megaPokemon: Array.isArray(raw.megaPokemon) ? raw.megaPokemon.map(stripMega) : [],
        };
        return JSON.stringify(slim);
      }
      return null;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [slimTcgdexPoolPlugin(), react(), tailwindcss()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 550,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/examples/jsm')) {
            return 'three-extras';
          }
          if (id.includes('node_modules/three')) {
            return 'three-core';
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'react-vendor';
          }
          if (
            id.includes('src/data/tcgdex_pool.json') ||
            id.includes('src/data/tcgdex_xy_pool.json')
          ) {
            return 'tcgdex-data';
          }
        },
      },
    },
  },
});
