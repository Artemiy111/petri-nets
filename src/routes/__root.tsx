import type { ReactNode } from 'react'
import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import ErrorScreen from '@/components/error-screen'
import MonitoringInit from '@/components/monitoring-init'
import TelemetryInit from '@/components/telemetry-init'
import WebVitals from '@/components/web-vitals'
import { Toaster } from '@/components/ui/sonner'
import { I18nProvider } from '@/lib/i18n'
import { getClientTelemetryConfig } from '@/lib/telemetry-config'
import '../globals.css'

export const Route = createRootRoute({
  loader: () => getClientTelemetryConfig(),
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Timed Petri Nets' },
      { name: 'description', content: 'Timed Petri nets simulator' },
    ],
    links: [{ rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
  }),
  errorComponent: ErrorScreen,
  component: RootComponent,
})

function RootComponent() {
  const config = Route.useLoaderData()

  return (
    <RootDocument>
      <I18nProvider>
        <Outlet />
        <Toaster />
        <MonitoringInit
          dsn={config.sentryDsn}
          environment={config.sentryEnvironment}
          release={config.sentryRelease}
          tracesSampleRate={config.sentryTracesSampleRate}
        />
        <TelemetryInit
          sampleRate={config.browserSampleRate}
          environment={config.otelEnvironment}
          release={config.otelRelease}
        />
        <WebVitals />
      </I18nProvider>
    </RootDocument>
  )
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
