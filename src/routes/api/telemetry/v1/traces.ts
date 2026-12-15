import { createFileRoute } from '@tanstack/react-router'
import { relayOtlpRequest } from '@/lib/otel-relay'

export const Route = createFileRoute('/api/telemetry/v1/traces')({
  server: {
    handlers: {
      POST: ({ request }) => relayOtlpRequest(request, 'traces'),
    },
  },
})
