export const time = (seconds: number) => {
  return [Math.floor(seconds / 3600) || null, Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60]
    .filter((v) => v !== null)
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
export const date = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
