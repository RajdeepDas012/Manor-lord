import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-[#181410] text-[#f5e8cf] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#1f1914] border border-[#8e473f] rounded-sm p-6 space-y-4 shadow-2xl">
            <h1
              className="text-2xl font-semibold text-[#f7ecd6]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Something interrupted the chronicle
            </h1>
            <p className="text-xs text-[#d6c2a2] break-words">
              Your local progress is safe. Reload to resume Aldervale Manor.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 bg-[#d4a24c] hover:bg-[#e3b562] text-[#1a140f] text-sm font-semibold rounded-sm cursor-pointer"
            >
              Reload Manor
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
