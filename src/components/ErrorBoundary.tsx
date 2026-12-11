import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Catches unexpected React render errors and displays a readable fallback UI
 * instead of a blank white screen.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Kasasiro Connect render error:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAF5] text-[#1F2937] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm text-center">
            <h1 className="text-xl font-bold text-[#1B7F3B] mb-2">
              Kasasiro Connect
            </h1>
            <p className="text-sm text-[#4B5563] mb-4">
              Something went wrong while loading the app.
            </p>
            <p className="text-xs font-mono bg-[#F3F4F6] text-[#1F2937] p-3 rounded-lg mb-5 break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B7F3B] text-white font-semibold hover:bg-[#15662F] transition-colors cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
