import { Component } from 'react';
import { Link } from 'react-router-dom';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error, info) {
    console.error('[MOWS ErrorBoundary]', error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <div className="bg-white rounded-3xl border border-[#09226C]/12 p-8 shadow-xs space-y-4">
            <p className="inline-block px-3 py-1 rounded-full bg-[#FFF4D6] text-[#09226C] text-xs font-bold uppercase tracking-wider">
              Something went wrong
            </p>
            <h1 className="font-display text-3xl text-[#09226C]">Oops! Page failed to display cleanly.</h1>
            <p className="text-sm text-[#09226C]/75">
              We caught a display issue while loading this page. Try refreshing or jump back to our shop.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs text-[#09226C]/55 bg-[#FFF9EB] rounded-xl px-3 py-2 font-mono break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.reload();
                }}
                className="px-6 py-2.5 rounded-full bg-[#09226C] text-white text-xs font-bold cursor-pointer"
              >
                Reload Page
              </button>
              <Link
                to="/shop"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="px-6 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold"
              >
                Browse Shop
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
