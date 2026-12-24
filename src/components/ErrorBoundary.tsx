import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function parseFriendlyErrorMessage(error: Error): string {
  const raw = error.message || '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 180 || /\bat\s+\S+:\d+/.test(trimmed)) {
    return 'Something went wrong while loading Gust & Glide. Please reload to continue.';
  }
  return trimmed;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: parseFriendlyErrorMessage(error),
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error caught by ErrorBoundary:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <main className="flex h-[100dvh] w-screen items-center justify-center bg-[#4D96C9] p-6">
          <div className="w-full max-w-md rounded-3xl border border-[#DDD4C4] bg-[#FAF6EE] p-6 text-center text-[#183247] shadow-2xl">
            <h1 className="font-display text-2xl font-extrabold">Gust &amp; Glide</h1>
            <p className="mt-2 text-sm text-[#4A6579]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-[#E05236] px-6 font-display text-sm font-extrabold text-white shadow-[0_4px_0_#B53720] hover:bg-[#C84329] cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
