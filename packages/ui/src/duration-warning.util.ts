import { time } from '@asyncvideo/api-client/format'

export const durationWarning = (expectedSeconds: number | undefined, duration: number) => {
  if (expectedSeconds === undefined || duration + 2 >= expectedSeconds) return
  return (
    'The server video is only ' +
    time(duration) +
    ' of ' +
    time(expectedSeconds) +
    ' recorded. Save the local files before discarding them.'
  )
}
