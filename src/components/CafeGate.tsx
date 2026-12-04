import type { ReactNode } from 'react'
import { Store } from 'lucide-react'
import { useCafe } from '../context/CafeContext'
import { EmptyState, ErrorState, LoadingState } from './ui'

/** Renders café pages once the café list is loaded and a café is selected. No staff PIN needed. */
export default function CafeGate({ children }: { children: ReactNode; feature?: string }) {
  const { cafes, selected } = useCafe()
  if (cafes.loading && !cafes.data) return <LoadingState label="Loading cafés…" />
  if (cafes.error && !cafes.data) return <ErrorState message={cafes.error} onRetry={cafes.reload} />
  if (!selected)
    return <EmptyState icon={Store} title="No cafés yet" description="Create your first café in Settings, then add staff to it." />
  return <>{children}</>
}
