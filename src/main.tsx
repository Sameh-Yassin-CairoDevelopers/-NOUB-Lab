import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  error: Error | null;
}

class StudioErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          dir="rtl"
          className="w-screen h-screen bg-[#060d18] text-slate-100 flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full rounded-2xl bg-slate-900 border border-amber-400/60 p-6 space-y-3 shadow-2xl">
            <h1 className="text-lg font-extrabold text-amber-300">
              حدث خطأ غير متوقع في تشغيل NOUB Studio
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              تأكد من دعم WebGL في المتصفح ومن أن التطبيق مبني عبر أمر البناء (dist) وليس من الملفات الخام.
            </p>
            <pre className="text-[11px] font-mono bg-black/50 p-3 rounded-lg text-red-300 overflow-x-auto">
              {this.state.error.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black"
            >
              إعادة تحميل الاستوديو
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StudioErrorBoundary>
    <App />
  </StudioErrorBoundary>,
);
