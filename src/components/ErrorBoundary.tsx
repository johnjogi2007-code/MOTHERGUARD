import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          displayMsg = `Database permission or sync issue (${parsed.operationType} on ${parsed.path}): ${parsed.error}`;
        }
      } catch {
        // plain error string
      }

      return (
        <div className="min-h-screen bg-[#F8F7F2] text-[#122337] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
            <p className="text-xs font-bold text-[#D65141]">Application Recovery</p>
            <h1 className="text-xl font-extrabold tracking-tight">Something interrupted MOTHERGUARD</h1>
            <p className="text-sm text-[#526270] leading-relaxed">{displayMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-bold text-white bg-[#1C9B91] rounded-xl hover:bg-[#147971] transition-colors cursor-pointer"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
