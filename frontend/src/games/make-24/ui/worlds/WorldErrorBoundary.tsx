import { Component, type ErrorInfo, type ReactNode } from "react";

type WorldErrorBoundaryProps = {
  fallback: ReactNode;
  children: ReactNode;
};

type WorldErrorBoundaryState = { failed: boolean };

/** 1つの世界のコードが壊れても、ほかの世界と切り替えを使えるようにする。 */
export class WorldErrorBoundary extends Component<
  WorldErrorBoundaryProps,
  WorldErrorBoundaryState
> {
  override state: WorldErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): WorldErrorBoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("メイク24の世界を描けない", error, info.componentStack);
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
