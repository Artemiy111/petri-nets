import { createFileRoute } from '@tanstack/react-router'
import { loggerApi } from '@/lib/logger'
import { recordWebVital } from '@/lib/web-vitals'

const METRICS = new Set(['CLS', 'FCP', 'INP', 'LCP', 'TTFB', 'FID'])

// A beacon is a few hundred bytes; anything larger is noise or abuse.
const MAX_BODY_BYTES = 1024

/**
 * Web Vitals sink. Writes one OTel-shaped JSON log record per metric, exports
 * it through OTLP logs when configured, and records it as an OTLP histogram
 * when metrics are configured.
 */
export const Route = createFileRoute('/api/vitals')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const declaredLength = Number(request.headers.get('content-length') ?? 0)
        if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
          return new Response(null, { status: 413 })
        }

        const metric = (await request.json().catch(() => null)) as Record<string, unknown> | null

        if (
          !metric ||
          typeof metric.name !== 'string' ||
          !METRICS.has(metric.name) ||
          typeof metric.value !== 'number' ||
          !Number.isFinite(metric.value)
        ) {
          return new Response(null, { status: 400 })
        }

        const rating = typeof metric.rating === 'string' ? metric.rating : undefined
        recordWebVital(metric.name, metric.value, rating)

        loggerApi.info('web-vital', {
          'web.vital.name': metric.name,
          'web.vital.value': metric.value,
          'web.vital.rating': rating,
          'web.vital.delta': metric.delta,
          'web.vital.id': metric.id,
          'navigation.type': metric.navigationType,
          'url.path': metric.path,
        })

        return new Response(null, { status: 204 })
      },
    },
  },
})
