import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start'
import { loggerApi } from '@/lib/logger'

const requestLogger = createMiddleware().server(
  async ({ next, request, pathname, handlerType }) => {
    const startedAt = performance.now()

    try {
      const result = await next()
      loggerApi.info('http.request', {
        'http.request.method': request.method,
        'url.path': pathname,
        'http.response.status_code': result.response.status,
        'http.server.request.duration_ms': Math.round((performance.now() - startedAt) * 100) / 100,
        'http.handler.type': handlerType,
      })
      return result
    } catch (error) {
      loggerApi.error('http.request.failed', {
        'http.request.method': request.method,
        'url.path': pathname,
        'http.response.status_code': 500,
        'http.server.request.duration_ms': Math.round((performance.now() - startedAt) * 100) / 100,
        'http.handler.type': handlerType,
        'error.type': error instanceof Error ? error.name : typeof error,
        'error.message': error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  },
)

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === 'serverFn' }),
    requestLogger,
  ],
}))
