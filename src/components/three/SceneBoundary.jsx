import { Component } from 'react';
export { useSceneCapabilities } from './useSceneCapabilities';

/**
 * Error boundary isolating WebGL / Three.js Canvas errors so any GPU/context loss
 * falls back cleanly to standard UI without crashing routes.
 */
export class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Fallback rendered cleanly
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}

export default SceneErrorBoundary;
