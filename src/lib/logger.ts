import {
  context,
  logs,
  trace,
  SeverityNumber,
  type AnyValue,
  type Attributes,
} from '@opentelemetry/api'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

type LogAttributes = Record<string, unknown>

const SEVERITY: Record<LogLevel, { number: SeverityNumber; text: string }> = {
  debug: { number: SeverityNumber.DEBUG, text: 'DEBUG' },
  info: { number: SeverityNumber.INFO, text: 'INFO' },
  warn: { number: SeverityNumber.WARN, text: 'WARN' },
  error: { number: SeverityNumber.ERROR, text: 'ERROR' },
}

const logger = logs.getLogger('petri-nets')

function otelAttributes(attributes: LogAttributes): Attributes {
  const result: Attributes = {}
  for (const [key, value] of Object.entries(attributes)) {
    if (value === undefined || value === null) continue
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      result[key] = value
    } else if (Array.isArray(value)) {
      result[key] = value.filter(
        (item): item is string | number | boolean =>
          typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean',
      )
    } else {
      result[key] = JSON.stringify(value) as AnyValue
    }
  }
  return result
}

/**
 * Writes each log record twice: to the console as one OTel-shaped JSON line,
 * and to the global OpenTelemetry LoggerProvider when one is registered.
 * The console line keeps local development and collector-less deployments useful.
 */
export function log(level: LogLevel, message: string, attributes: LogAttributes = {}) {
  const { number, text } = SEVERITY[level]
  const traceId = trace.getSpan(context.active())?.spanContext().traceId
  const spanId = trace.getSpan(context.active())?.spanContext().spanId
  const timestamp = new Date().toISOString()
  const cleanAttributes = otelAttributes(attributes)

  console[level === 'debug' ? 'log' : level](
    JSON.stringify({
      timestamp,
      observedTimestamp: timestamp,
      severityNumber: number,
      severityText: text,
      body: message,
      attributes: cleanAttributes,
      trace_id: traceId,
      span_id: spanId,
    }),
  )

  logger.emit({
    timestamp: new Date(timestamp),
    severityNumber: number,
    severityText: text,
    body: message,
    attributes: cleanAttributes,
  })
}

export const loggerApi = {
  debug: (message: string, attributes?: LogAttributes) => log('debug', message, attributes),
  info: (message: string, attributes?: LogAttributes) => log('info', message, attributes),
  warn: (message: string, attributes?: LogAttributes) => log('warn', message, attributes),
  error: (message: string, attributes?: LogAttributes) => log('error', message, attributes),
}
