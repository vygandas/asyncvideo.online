export const recordingClock = (now = () => performance.now()) => {
  let start: number | undefined = now()
  let elapsed = 0
  const seconds = () => (elapsed + (start === undefined ? 0 : now() - start)) / 1000
  const pause = () => {
    if (start === undefined) return
    elapsed += now() - start
    start = undefined
  }
  const resume = () => {
    start ??= now()
  }
  return { seconds, pause, resume }
}
