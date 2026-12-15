import {
  createStartHandler,
  defaultStreamHandler,
  handleStartError,
} from '@tanstack/react-start/server'
import { createServerEntry } from '@tanstack/react-start/server-entry'
import { reportError } from '@/lib/monitoring'
import { initTelemetry } from '@/lib/telemetry'

// Start tracing, metrics and logs before the first request reaches the app.
initTelemetry()

const startHandler = createStartHandler(defaultStreamHandler)

export default createServerEntry({
  async fetch(request, opts) {
    try {
      return await startHandler(request, opts)
    } catch (error) {
      reportError(error, { source: 'server-entry' })
      return handleStartError(error)
    }
  },
})
