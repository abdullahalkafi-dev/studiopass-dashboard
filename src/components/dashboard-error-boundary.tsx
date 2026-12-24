"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { Notice, NOTICE_BUTTON } from "@/components/shared/notice";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class DashboardErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[Dashboard ErrorBoundary]", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Notice title="The dashboard could not be shown" message="Something went wrong while loading it. Please reload the page.">
          <button type="button" onClick={() => window.location.reload()} className={NOTICE_BUTTON.main}>
            <RefreshCw size={17} />
            Reload
          </button>
          {this.state.error && <p className="w-full max-w-lg break-words text-xs text-muted-foreground">{this.state.error.message}</p>}
        </Notice>
      );
    }
    return this.props.children;
  }
}
