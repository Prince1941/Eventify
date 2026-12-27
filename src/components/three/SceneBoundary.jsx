import { Component } from 'react';

/**
 * Error boundary isolating WebGL / React Three Fiber failures so any GPU or
 * context-creation error seamlessly falls back to static UI without breaking routes.
 */
export default class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Intentionally silent: visual fallback handles unavailable WebGL cleanly
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}
