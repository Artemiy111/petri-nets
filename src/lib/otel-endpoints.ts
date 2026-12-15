export type OtelSignal = 'traces' | 'metrics' | 'logs'

/**
 * Resolves the OTLP/HTTP endpoint for one signal. A signal-specific variable
 * wins; otherwise the signal path is appended to the base endpoint.
 */
export function endpointFromEnv(signal: OtelSignal) {
  const specific = process.env[`OTEL_EXPORTER_OTLP_${signal.toUpperCase()}_ENDPOINT`]?.trim()
  if (specific) return specific

  const base = process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim()
  return base ? `${base.replace(/\/+$/, '')}/v1/${signal}` : undefined
}

export function isTelemetryConfigured() {
  return Boolean(endpointFromEnv('traces') || endpointFromEnv('metrics') || endpointFromEnv('logs'))
}
