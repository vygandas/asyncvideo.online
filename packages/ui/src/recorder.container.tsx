import { desktop } from '@asyncvideo/api-client/desktop'

import { AudioLines, Video as Camera, ChevronRight, Mic, MicOff, Monitor } from 'lucide-react'
import { Controls } from './controls.organism'
import { useRecorder, type RecorderProps } from './recorder.hook'

export const Recorder = (props: RecorderProps) => {
  const { isWhisperAvailable } = props
  const {
    title,
    setTitle,
    mic,
    setMic,
    isClean,
    setClean,
    quality,
    setQuality,
    isTranscribing,
    setTranscribe,
    deviceList,
    sourceList,
    setSources,
    state,
    setState,
    label,
    unavailableList,
    seconds,
    error,
    meter,
    isActive,
    stopTest,
    checkMic,
    pause,
    stop,
    start,
  } = useRecorder(props)
  if (sourceList.length)
    return (
      <>
        <h2>Choose what to share</h2>
        <div className="sources">
          {sourceList.map((source) => (
            <button className="source-choice-button" key={source.id} onClick={() => start(source)}>
              <img src={source.preview} alt="" />
              <span>{source.name}</span>
            </button>
          ))}
        </div>
        <button
          className="source-cancel-button"
          onClick={() => {
            setSources([])
            setState('idle')
          }}
        >
          Cancel
        </button>
      </>
    )
  if (isActive)
    return (
      <Controls
        state={state}
        label={label}
        seconds={seconds}
        isDesktop={!!desktop}
        unavailableList={unavailableList}
        pause={pause}
        stop={stop}
      />
    )
  return (
    <div className="stack">
      <label>
        Video title
        <input
          className="recording-title-input"
          placeholder="Untitled recording"
          value={title}
          maxLength={150}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        <span className="row">
          <Monitor /> Video quality
        </span>
        <select
          className="video-quality-select"
          aria-label="Video quality"
          value={quality}
          onChange={(e) => {
            setQuality(e.target.value)
            localStorage.setItem('quality', e.target.value)
          }}
        >
          <option value="2">Compact · 2 Mbps</option>
          <option value="4">Balanced · 4 Mbps</option>
          <option value="8">High detail · 8 Mbps</option>
        </select>
      </label>
      <label>
        <span className="row">{mic === 'off' ? <MicOff /> : <Mic />} Microphone</span>
        <select
          className="microphone-device-select"
          aria-label="Microphone"
          value={mic}
          onChange={(e) => {
            stopTest()
            setMic(e.target.value)
            localStorage.setItem('microphone', e.target.value)
          }}
        >
          <option value="default">System default</option>
          <option value="off">No microphone</option>
          {deviceList.map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || 'Microphone ' + (i + 1)}
            </option>
          ))}
        </select>
      </label>
      {mic !== 'off' && (
        <>
          <div className="row">
            <button className="microphone-test-button text" onClick={checkMic}>
              <AudioLines />
              Test mic
            </button>
            <div className="meter">
              <div ref={meter} />
            </div>
          </div>
          <label className="check">
            <input
              className="noise-reduction-input"
              type="checkbox"
              checked={isClean}
              onChange={(e) => {
                setClean(e.target.checked)
                localStorage.setItem('clean', String(e.target.checked))
              }}
            />
            Reduce noise and level volume
          </label>
          {desktop && (
            <label
              className="check"
              title={isWhisperAvailable ? '' : 'Configure WHISPER_MODEL to enable captions'}
            >
              <input
                className="local-captions-input"
                type="checkbox"
                disabled={!isWhisperAvailable}
                checked={isTranscribing}
                onChange={(e) => {
                  setTranscribe(e.target.checked)
                  localStorage.setItem('speech', String(e.target.checked))
                }}
              />
              Local captions {isWhisperAvailable ? '' : '· model required'}
            </label>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        className="recorder-start-button primary large"
        onClick={() => start()}
        disabled={state !== 'idle'}
      >
        <Camera />
        {state === 'saving' ? 'Saving…' : 'Choose screen & record'}
        <ChevronRight />
      </button>
      <small>Stopping uploads your video and copies an unlisted link.</small>
    </div>
  )
}
