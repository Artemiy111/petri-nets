import { useEffect } from 'react'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import { reportError } from '@/lib/monitoring'

export default function ErrorScreen({ error, reset }: ErrorComponentProps) {
  const { t } = useI18n()

  useEffect(() => {
    reportError(error, { source: 'route-error' })
  }, [error])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="text-lg font-medium">{t('errorTitle')}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{t('errorDescription')}</p>
      <Button variant="outline" onClick={reset}>
        {t('tryAgain')}
      </Button>
    </div>
  )
}
