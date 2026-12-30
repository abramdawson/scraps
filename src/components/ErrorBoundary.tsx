import { Component, type ErrorInfo, type ReactNode } from "react";
import { COL_ONE_KEY, COL_TWO_KEY, readColumn } from "../lib/storage";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  copied: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, copied: false };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Scraps runtime error:", error, info);
  }

  handleCopyRaw = async () => {
    const colOne = readColumn(COL_ONE_KEY) ?? "";
    const colTwo = readColumn(COL_TWO_KEY) ?? "";
    const payload = [colOne, colTwo].filter(Boolean).join("\n\n---\n\n");
    try {
      await navigator.clipboard.writeText(payload);
      this.setState({ copied: true });
    } catch {
      // Clipboard may be unavailable; user can still reload.
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-6 font-mono text-sm text-gray-900">
        <div className="max-w-md w-full bg-white border border-gray-300 p-6 space-y-4">
          <h1 className="font-bold text-base">Something went wrong</h1>
          <p className="text-gray-700">
            Your notes in browser storage were not deleted. You can reload or
            copy your raw saved text below.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3 py-1.5 bg-gray-900 text-white text-xs cursor-pointer"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={this.handleCopyRaw}
              className="px-3 py-1.5 border border-gray-400 text-xs cursor-pointer"
            >
              {this.state.copied ? "Copied" : "Copy saved notes"}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
