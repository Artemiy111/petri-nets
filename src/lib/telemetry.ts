import { context, logs, metrics, trace } from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { defaultResource, resourceFromAttributes } from '@opentelemetry/resources'
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs'
import { MeterProvider, PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics'
import {
  BatchSpanProcessor,
  ParentBasedSampler,
  TraceIdRatioBasedSampler,
  TracerProvider,
} from '@opentelemetry/sdk-trace'
import { loggerApi } from '@/lib/logger'
import { endpointFromEnv, isTelemetryConfigured } from '@/lib/otel-endpoints'

export { isTelemetryConfigured }

let initialized = false

function sampleRateFromEnv(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : fallback
}

function resourceFor(environment: string, release: string | undefined) {
  const attributes: Record<string, string> = {
    'service.name': process.env.OTEL_SERVICE_NAME?.trim() || 'petri-nets',
    'deployment.environment.name': environment,
  }
  if (release) attributes['service.version'] = release

  return defaultResource().merge(resourceFromAttributes(attributes))
}

/**
 * Starts OTLP/HTTP trace, metric and log pipelines for the server. The
 * exporter endpoints are optional and independent. Without any endpoint the
 * SDK is not loaded, and log records still go to stdout as JSON lines.
 */
export function initTelemetry() {
  if (initialized) return
  if (!isTelemetryConfigured()) return
  initialized = true

  const environment = process.env.OTEL_ENVIRONMENT?.trim() || process.env.NODE_ENV || 'production'
  const release =
    process.env.OTEL_SERVICE_VERSION?.trim() || process.env.SENTRY_RELEASE?.trim() || undefined
  const resource = resourceFor(environment, release)

  const traceUrl = endpointFromEnv('traces')
  if (traceUrl) {
    const contextManager = new AsyncLocalStorageContextManager()
    contextManager.enable()
    context.setGlobalContextManager(contextManager)

    const rate = sampleRateFromEnv(process.env.OTEL_TRACES_SAMPLE_RATE, 1)
    const provider = new TracerProvider({
      resource,
      sampler: new ParentBasedSampler({ root: new TraceIdRatioBasedSampler(rate) }),
      spanProcessors: [
        new BatchSpanProcessor({
          exporter: new OTLPTraceExporter({ url: traceUrl }),
        }),
      ],
    })
    trace.setGlobalTracerProvider(provider)
  }

  const logUrl = endpointFromEnv('logs')
  if (logUrl) {
    const provider = new LoggerProvider({
      resource,
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({ url: logUrl }),
        }),
      ],
    })
    logs.setGlobalLoggerProvider(provider)
  }

  const metricUrl = endpointFromEnv('metrics')
  if (metricUrl) {
    const reader = new PeriodicExportingMetricReader({
      exporter: new OTLPMetricExporter({ url: metricUrl }),
      // Web Vitals arrive rarely; a shorter interval keeps local debugging responsive.
      exportIntervalMillis: 10_000,
    })
    metrics.setGlobalMeterProvider(new MeterProvider({ resource, readers: [reader] }))
  }

  loggerApi.info('telemetry.initialized', {
    'otel.traces.enabled': Boolean(traceUrl),
    'otel.metrics.enabled': Boolean(metricUrl),
    'otel.logs.enabled': Boolean(logUrl),
    'service.name': process.env.OTEL_SERVICE_NAME?.trim() || 'petri-nets',
    'deployment.environment.name': environment,
  })
}
