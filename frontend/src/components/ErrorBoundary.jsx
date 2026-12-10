import { Component } from 'react'
import { RotateCcw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('Dashboard render error', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-sand-50 px-6">
          <div className="card max-w-md p-8 text-center">
            <p className="eyebrow">Something broke</p>
            <h1 className="mt-3 font-display text-2xl font-semibold">
              The dashboard could not render.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-mute">
              Reload to reconnect to the analytics API. If the problem persists, check the API
              health endpoint.
            </p>
            <button
              type="button"
              className="btn btn-dark mt-6"
              onClick={() => window.location.reload()}
            >
              <RotateCcw size={14} /> Reload dashboard
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
