import { createServerFn } from '@tanstack/react-start'

export type ClientTelemetryConfig = {
  sentryDsn?: string
  sentryEnvironment: string
  sentryRelease?: string
  sentryTracesSampleRate: number
  browserSampleRate: number
  otelEnvironment: string
  otelRelease?: string
}

function sampleRateFromEnv(value: string | undefined, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : fallback
}

/**
 * Runtime monitoring config is read on the server per request so one image
 * works in every environment without a rebuild.
 */
export const getClientTelemetryConfig = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ClientTelemetryConfig> => {
    const dsn = process.env.SENTRY_DSN?.trim() || undefined
    const release = process.env.SENTRY_RELEASE?.trim() || undefined

    const otelConfigured =
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim() ||
      process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim() ||
      process.env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT?.trim()

    return {
      sentryDsn: dsn,
      sentryEnvironment:
        process.env.SENTRY_ENVIRONMENT?.trim() || process.env.NODE_ENV || 'production',
      sentryRelease: release,
      sentryTracesSampleRate: sampleRateFromEnv(process.env.SENTRY_TRACES_SAMPLE_RATE),
      browserSampleRate: otelConfigured
        ? sampleRateFromEnv(
            process.env.OTEL_BROWSER_SAMPLE_RATE?.trim() || process.env.OTEL_TRACES_SAMPLE_RATE,
            1,
          )
        : 0,
      otelEnvironment: process.env.OTEL_ENVIRONMENT?.trim() || process.env.NODE_ENV || 'production',
      otelRelease: process.env.OTEL_SERVICE_VERSION?.trim() || release,
    }
  },
)
