import { lazy, Suspense } from 'react'
import { ClientOnly, createFileRoute } from '@tanstack/react-router'

// The simulator is an interactive canvas. Load it on the client only, so the
// server does not load React Flow and the icon set on every boot.
const PetriNetSimulator = lazy(() => import('@/components/petri-net-simulator'))

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <main className="flex min-h-screen flex-col">
      <ClientOnly fallback={null}>
        <Suspense fallback={null}>
          <PetriNetSimulator />
        </Suspense>
      </ClientOnly>
    </main>
  )
}
