import { useState } from 'react';
import { createInitialState, importGameStateJson, saveGameState, type LoadResult } from '../engine/economy';
import type { GameState } from '../types';

export function downloadSave(json: string, filename: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SaveRecovery({ failure, onRestore }: {
  failure: Extract<LoadResult, { ok: false }>;
  onRestore: (state: GameState, revision: number) => void;
}) {
  const [error, setError] = useState(failure.error);
  const [json, setJson] = useState('');
  const restore = (state: GameState) => {
    if (!window.confirm('此操作将替换当前本地存档。请先导出原始数据，确定继续？')) return;
    const result = saveGameState(state);
    if (result.ok) onRestore(state, result.revision ?? 1);
    else setError('写入失败，请检查存储权限或剩余空间。');
  };

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6 text-slate-100">
      <h1 className="text-xl font-bold">无法载入卡店存档</h1>
      <p role="alert" className="text-amber-300">{error}</p>
      <p>未覆盖本地存档。请先保留原始数据，再尝试恢复。</p>
      <button className="rounded bg-slate-700 px-3 py-2" onClick={() => location.reload()}>重新读取</button>
      {failure.raw !== null && (
        <>
          <button className="ml-2 rounded bg-slate-700 px-3 py-2" onClick={() => downloadSave(failure.raw!, 'emerald-original.json')}>
            导出原始存档
          </button>
          <textarea className="block w-full rounded bg-slate-800 p-3" rows={6} aria-label="备份 JSON"
            placeholder="粘贴备份 JSON" value={json} onChange={(e) => setJson(e.target.value)} />
          <button className="rounded bg-emerald-700 px-3 py-2" onClick={() => {
            const result = importGameStateJson(json);
            if (result.ok) restore(result.state);
            else setError(result.error);
          }}>恢复备份</button>
          <button className="ml-3 text-rose-300" onClick={() => restore(createInitialState())}>重置为新游戏</button>
        </>
      )}
    </main>
  );
}
