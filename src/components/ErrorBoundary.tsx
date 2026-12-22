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
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F2E9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E8DFD2] rounded-xl p-8 shadow-sm">
            <p className="text-xs font-mono text-[#8F6A26] uppercase tracking-wider mb-2">
              Workspace Recovery
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#302D2A] mb-3">
              Unable to complete this operation
            </h1>
            <p className="text-sm text-[#766B60] mb-6 leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-lg bg-[#711F22] hover:bg-[#5A171A] text-white text-sm font-medium transition-colors"
            >
              Return to Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
