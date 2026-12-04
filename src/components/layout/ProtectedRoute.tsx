import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Spinner } from '../ui'

/** Only renders children for a verified admin session (checked against GET /api/admin/session). */
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const loc = useLocation()
  if (status === 'loading')
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Spinner />
      </div>
    )
  if (status === 'signed-out') return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  return <>{children}</>
}
