import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info.componentStack);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#04060f] px-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-white/12 bg-[#080c18] p-6 shadow-2xl">
            <h2 className="font-display text-lg font-semibold">Kutilmagan xatolik yuz berdi</h2>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false })}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-white/18 bg-white/8 px-4 text-sm font-medium text-white hover:bg-white/15 cursor-pointer"
              >
                Qayta urinish
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-slate-950 hover:bg-slate-200 cursor-pointer"
              >
                Sahifani yangilash
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
