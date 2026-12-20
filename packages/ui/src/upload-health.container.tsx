import { desktop } from '@asyncvideo/api-client/desktop'
import { useEffect } from 'react'
import type { CaptureBytes } from './record-session.util'
import { dashboardApi } from './state/dashboard.api'
import { UploadHealth } from './upload-health.molecule'
import { uploadHealth } from './upload-health.util'

interface HealthProps {
  captureBytes?: CaptureBytes
}

export const UploadHealthStatus = ({ captureBytes }: HealthProps) => {
  const { data } = dashboardApi.useUploadStatusQuery(undefined, { pollingInterval: 15000 })
  const health = data && uploadHealth(data, captureBytes)
  const warning = captureBytes && health?.warning
  useEffect(() => {
    if (!desktop || !warning) return
    const warn = () => console.info('Recorder tray warning unavailable')
    void desktop.captureWarning(warning).catch(warn)
    return () => {
      void desktop?.captureWarning('').catch(warn)
    }
  }, [warning])
  if (!health) return null
  return <UploadHealth {...health} />
}
