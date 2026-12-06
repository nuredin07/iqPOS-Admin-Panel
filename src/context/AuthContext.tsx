import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { adminApi } from '../api/admin'
import { onUnauthorized } from '../api/client'

type Status = 'loading' | 'signed-out' | 'signed-in'

type AuthValue = {
  status: Status
  /** Whether the server can show staff PINs (PIN_ENCRYPTION_KEY + pin_enc column configured). */
  pinReveal: boolean
  /** Email of the signed-in admin account (from the database). */
  email: string
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [pinReveal, setPinReveal] = useState(false)
  const [email, setEmail] = useState('')

  useEffect(() => {
    adminApi
      .session()
      .then((s) => {
        if (!s) return setStatus('signed-out')
        setPinReveal(s.pinReveal)
        setEmail(s.email)
        setStatus('signed-in')
      })
      .catch(() => setStatus('signed-out'))
    return onUnauthorized('admin', () => setStatus('signed-out'))
  }, [])

  // Email and password are both checked by the server against the admin_accounts table.
  const login = useCallback(async (emailInput: string, password: string) => {
    const s = await adminApi.login(emailInput.trim(), password)
    setPinReveal(s.pinReveal)
    setEmail(s.email)
    setStatus('signed-in')
  }, [])

  const logout = useCallback(async () => {
    await adminApi.logout().catch(() => {})
    setStatus('signed-out')
  }, [])

  const value = useMemo(() => ({ status, pinReveal, email, login, logout }), [status, pinReveal, email, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const v = useContext(AuthContext)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}
