export const mixAudio = async (inputList: MediaStreamTrack[]) => {
  if (inputList.length < 2) return { trackList: inputList }
  const context = new AudioContext()
  const close = () => void context.close()
  try {
    const destination = context.createMediaStreamDestination()
    const compressor = context.createDynamicsCompressor()
    compressor.connect(destination)
    for (const track of inputList) {
      context.createMediaStreamSource(new MediaStream([track])).connect(compressor)
    }
    await context.resume()
    const trackList = destination.stream.getAudioTracks()
    return {
      trackList,
      close: () => {
        trackList.forEach((track) => track.stop())
        close()
      },
    }
  } catch (reason) {
    close()
    throw reason
  }
}
