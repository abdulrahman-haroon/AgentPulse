import { Component, type ReactNode } from "react";

type State = { error: Error | null };

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="empty" role="alert" style={{ margin: 24 }}>
        <h3>Something went wrong</h3>
        <p className="muted">{this.state.error.message}</p>
        <button type="button" className="primary" onClick={() => location.reload()}>Reload</button>
      </div>
    );
  }
}
