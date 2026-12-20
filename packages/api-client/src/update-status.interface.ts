export interface UpdateStatus {
  phase:
    'idle' | 'checking' | 'available' | 'current' | 'downloading' | 'ready' | 'installing' | 'failed'
  version: string
  isBusy: boolean
}
