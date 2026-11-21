import { Component, type ReactNode } from 'react';

type Props = {
  children: ReactNode;
  onError?: () => void;
  onRetry?: () => void;
};
type State = { failed: boolean };

export default class PanelErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onError?.();
  }

  render(): ReactNode {
    if (this.state.failed) {
      return (
        <div role="alert">
          <p>Report unavailable. Check your connection, then try again.</p>
          {this.props.onRetry && (
            <button onClick={this.props.onRetry}>Try again</button>
          )}
          <button onClick={() => window.location.reload()}>Reload page</button>
        </div>
      );
    }
    return this.props.children;
  }
}
