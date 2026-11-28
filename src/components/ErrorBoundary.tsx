import { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  friendlyMessage: string;
}

function formatErrorMessage(error: Error): string {
  try {
    const parsed = JSON.parse(error.message) as {
      error?: string;
      operationType?: string;
      path?: string;
    };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('permission')) {
        return 'Your session does not have permission to access or modify that saved record. Please sign in with your verified Google account and try again.';
      }
      return `Unable to sync with cloud storage (${parsed.operationType || 'request'}). Please refresh and try again.`;
    }
  } catch {
    // Not a structured JSON Firestore error
  }
  return error.message || 'An unexpected application error occurred.';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    friendlyMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      friendlyMessage: formatErrorMessage(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, friendlyMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FCF9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-sm bg-[#EBF8F2] text-[#0D9488] mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-3xl text-[#0E3B2B] font-normal">
              Something interrupted Skinfusion
            </h1>
            <p className="text-xs text-[#3E5C50] leading-relaxed">
              {this.state.friendlyMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Storefront</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
