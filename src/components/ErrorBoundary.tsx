import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMsg: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      errorMsg: error instanceof Error ? error.message : String(error),
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-slate-900 p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-base font-black text-white">页面遇到意外渲染异常</h1>
          <p className="mt-2 text-xs text-slate-400">
            你的卡店存档保存在浏览器本地存储中不会丢失，点击下方按钮即可重新加载恢复。
          </p>
          {this.state.errorMsg && (
            <pre className="mt-3 max-h-28 overflow-auto rounded-lg bg-slate-950 p-2.5 text-left font-mono text-[10px] text-rose-300">
              {this.state.errorMsg}
            </pre>
          )}
          <div className="mt-5 flex items-center justify-center gap-2.5">
            <button
              onClick={() => window.location.reload()}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              刷新恢复
            </button>
            <button
              onClick={() => this.setState({ hasError: false, errorMsg: '' })}
              className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
            >
              尝试继续
            </button>
          </div>
        </div>
      </div>
    );
  }
}
