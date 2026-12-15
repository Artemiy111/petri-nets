import { createFileRoute } from '@tanstack/react-router'
import PetriNetSimulator from '@/components/petri-net-simulator'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <main className="flex min-h-screen flex-col">
      <PetriNetSimulator />
    </main>
  )
}
