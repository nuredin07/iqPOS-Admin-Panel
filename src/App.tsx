import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { CafeProvider } from './context/CafeContext'
import { ToastProvider } from './components/ui/Toast'
import ProtectedRoute from './components/layout/ProtectedRoute'
import AppLayout from './components/layout/AppLayout'
import { LoadingState } from './components/ui'
import PageErrorBoundary from './components/PageErrorBoundary'
import Login from './pages/Login'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Orders = lazy(() => import('./pages/Orders'))
const Tables = lazy(() => import('./pages/Tables'))
const Menu = lazy(() => import('./pages/Menu'))
const Categories = lazy(() => import('./pages/Categories'))
const Staff = lazy(() => import('./pages/Staff'))
const Customers = lazy(() => import('./pages/Customers'))
const Reports = lazy(() => import('./pages/Reports'))
const Settings = lazy(() => import('./pages/Settings'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              element={
                <ProtectedRoute>
                  <CafeProvider>
                    <AppLayout />
                  </CafeProvider>
                </ProtectedRoute>
              }
            >
              {(
                [
                  ['/', Dashboard],
                  ['/orders', Orders],
                  ['/tables', Tables],
                  ['/menu', Menu],
                  ['/categories', Categories],
                  ['/staff', Staff],
                  ['/customers', Customers],
                  ['/reports', Reports],
                  ['/settings', Settings],
                  ['*', NotFound],
                ] as const
              ).map(([path, Page]) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <PageErrorBoundary resetKey={path}>
                      <Suspense fallback={<LoadingState />}>
                        <Page />
                      </Suspense>
                    </PageErrorBoundary>
                  }
                />
              ))}
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
