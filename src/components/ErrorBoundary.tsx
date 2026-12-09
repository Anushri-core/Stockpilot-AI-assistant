import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && typeof parsed.error === 'string') {
        readable = `Database access error (${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'collection'}): ${parsed.error}`;
      }
    } catch {
      // Non-JSON error message; keep as-is
    }
    return {
      hasError: true,
      message: readable,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('StockPilot ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#101426] text-[#F5F7FF] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-[#1C2540] border border-[#FF647C]/45 p-7 shadow-[0_24px_60px_rgba(0,0,0,0.45)] text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FF647C]/15 border border-[#FF647C]/40 text-[#FF8599] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-[#F5F7FF]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#A7B1CC] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload Application</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
