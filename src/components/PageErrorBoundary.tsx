import { Component, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

type State = { error: Error | null }

/**
 * Catches errors while loading or rendering a page, so the app never goes blank.
 * The common case: the dev server was stopped/restarted and a lazily loaded page
 * can no longer be downloaded ("Failed to fetch dynamically imported module").
 */
export default class PageErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const loadFailed = /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(error.message)
    return (
      <div className="state error" role="alert">
        <span className="state-icon">
          <AlertTriangle size={22} />
        </span>
        <h3>{loadFailed ? 'This page couldn’t be loaded' : 'Something went wrong on this page'}</h3>
        <p>
          {loadFailed
            ? 'The admin panel server isn’t reachable — it may have been stopped or restarted. Make sure it’s running (npm run dev), then reload.'
            : error.message}
        </p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          <RefreshCw size={16} /> Reload
        </button>
      </div>
    )
  }
}
