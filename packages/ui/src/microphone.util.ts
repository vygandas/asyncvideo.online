export const listMicrophones = async () =>
  (await navigator.mediaDevices.enumerateDevices()).filter(
    (device) => device.kind === 'audioinput' && device.deviceId && device.deviceId !== 'default',
  )
