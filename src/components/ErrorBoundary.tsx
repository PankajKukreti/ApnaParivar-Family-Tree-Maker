import React from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Keep family data private; avoid logging records to console.
  }

  handleRecover = () => {
    this.setState({ hasError: false });
  };

  handleResetReload = () => {
    try {
      window.localStorage.removeItem('family_tree_v1_data');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen dot-canvas text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-md w-full floating-pill rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold mb-3">
              Something interrupted the view
            </h1>
            <p className="text-sm text-[#66635E] mb-6 leading-relaxed">
              Your family tree is still saved on this device. Try opening the view again, or start over with the example tree if needed.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleRecover}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] whitespace-nowrap cursor-pointer"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={this.handleResetReload}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#E5E5E0] bg-white text-[#1C1917] text-sm font-medium hover:bg-[#F7F7F5] whitespace-nowrap cursor-pointer"
              >
                Start Over
              </button>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
