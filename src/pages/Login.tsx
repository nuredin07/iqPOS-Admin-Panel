import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, Eye, EyeOff, Lock, Mail, ShieldCheck, Store } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../api/client'
import { Button, Field, Input } from '../components/ui'

export default function Login() {
  const { status, login } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'signed-in') return <Navigate to="/" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(email, password)
      const from = (loc.state as { from?: string } | null)?.from
      nav(from && from !== '/login' ? from : '/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth-art">
        <div className="brand" style={{ margin: 0, padding: 0, border: 0, background: 'none' }}>
          <span className="brand-ring">
            <img src="/iqpos-mark.png" alt="iqPOS" />
          </span>
          <span className="brand-divider" />
          <div>
            <b>
              <span>iq<span className="grad-text">POS</span></span>
              <span className="tag">Admin</span>
            </b>
            <small>Powered by Grafiq</small>
          </div>
        </div>
        <div>
          <h2>Every café you run, in one calm place.</h2>
          <p>Revenue, orders, tables, menus and staff across all of your locations — connected live to your POS.</p>
          <div className="auth-points">
            <div>
              <Store size={18} /> Manage every café from a single account
            </div>
            <div>
              <BarChart3 size={18} /> Real-time revenue and product analytics
            </div>
            <div>
              <ShieldCheck size={18} /> Secure, httpOnly sessions with role-based access
            </div>
          </div>
        </div>
        <p style={{ fontSize: 12.5, color: '#ada3da', margin: 0 }}>© {new Date().getFullYear()} Grafiq</p>
      </div>

      <div className="auth-panel">
        <form className="auth-form" onSubmit={submit} noValidate>
          <div>
            <h1>Sign in</h1>
            <p className="muted" style={{ marginTop: 6 }}>
              Use your administrator account to access the panel.
            </p>
          </div>
          <Field label="Email" htmlFor="email">
            <div className="input-icon">
              <Mail size={16} />
              <Input id="email" type="email" autoComplete="username" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
            </div>
          </Field>
          <Field label="Password" htmlFor="password">
            <div className="input-icon" style={{ position: 'relative' }}>
              <Lock size={16} />
              <Input
                id="password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ paddingRight: 40 }}
              />
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                style={{ position: 'absolute', right: 3, top: 3, height: 32, width: 32 }}
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>
          {error && (
            <div className="notice bad" role="alert">
              <span>{error}</span>
            </div>
          )}
          <Button type="submit" variant="primary" block loading={busy} disabled={!email || !password}>
            Sign in
          </Button>
          <p className="faint" style={{ fontSize: 12, textAlign: 'center' }}>
            Too many failed attempts lock sign-in for 5 minutes.
          </p>
        </form>
      </div>
    </div>
  )
}
