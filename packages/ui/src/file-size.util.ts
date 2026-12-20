export const fileSize = (bytes: number) => {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1048576) return Math.ceil(bytes / 1024) + ' KiB'
  return (bytes / 1048576).toFixed(1) + ' MiB'
}
