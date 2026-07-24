'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[Dashboard ErrorBoundary] Uncaught UI render error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-6">
          <div className="bg-white rounded-lg border border-[#E3E1D9] shadow-md p-6 max-w-md w-full space-y-4 text-center">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
              !
            </div>
            <h2 className="text-lg font-bold text-[#1C1C1C]">Regulator Dashboard Component Error</h2>
            <p className="text-xs text-[#6B6B6B]">
              An unexpected UI rendering error occurred. The error details have been logged for monitoring.
            </p>
            {this.state.error && (
              <pre className="text-[10px] font-mono bg-gray-100 p-2.5 rounded text-red-700 text-left overflow-x-auto">
                {this.state.error.message}
              </pre>
            )}
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="px-4 py-2 bg-[#1B4332] text-white text-xs font-semibold rounded hover:bg-[#2D6A4F] transition"
            >
              Reset Dashboard Interface
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
