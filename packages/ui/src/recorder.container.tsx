import { desktop } from '@asyncvideo/api-client/desktop'

import {
  AudioLines,
  Video as Camera,
  ChevronRight,
  Mic,
  MicOff,
  Monitor,
  VideoOff,
  Webcam,
} from 'lucide-react'
import { RecordingOptions } from './recording-options.molecule'
import { CameraPlacement } from './camera-preview.container'
import { UploadHealthStatus } from './upload-health.container'
import { Controls } from './controls.organism'
import { useRecorder, type RecorderProps } from './recorder.hook'

export const Recorder = (props: RecorderProps) => {
  const { isWhisperAvailable } = props
  const {
    camera,
    captureBytes,
    isSavingSources,
    keepSources,
    isDesktopAudio,
    setDesktopAudio,
    display,
    ratio,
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
    countdown,
    error,
    meter,
    isActive,
    isAutoPaused,
    confirmation,
    stopTest,
    checkMic,
    pause,
    stop,
    start,
  } = useRecorder(props)
  if (countdown)
    return (
      <div className="recording" role="status">
        <div className="clock">{countdown}</div>
        <p>Switch away or minimize this window before recording starts.</p>
      </div>
    )
  if (sourceList.length)
    return (
      <>
        <h2>Choose what to share</h2>
        <p className="capture-hint">
          Reopening the recorder pauses full-screen recording. Use the tray menu or Ctrl / ⌘ + Shift + S
          to stop.
        </p>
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
            camera.clear()
            setSources([])
            setState('idle')
          }}
        >
          Cancel
        </button>
      </>
    )
  const preview = camera.stream && (
    <CameraPlacement
      webcam={camera.stream}
      screen={desktop && state === 'paused' ? undefined : display}
      ratio={display ? ratio : 16 / 9}
      layout={camera.layout}
      onChange={camera.update}
    />
  )
  if (isActive)
    return (
      <div className="active-recorder">
        <UploadHealthStatus captureBytes={captureBytes} />
        {(isDesktopAudio || isSavingSources) && (
          <small className="recording-mode-summary">
            {[isDesktopAudio && 'Desktop audio on', isSavingSources && 'Saving separate sources']
              .filter(Boolean)
              .join(' · ')}
          </small>
        )}
        {camera.error && <p role="alert">{camera.error}</p>}
        <Controls
          state={state}
          isAutoPaused={isAutoPaused}
          confirmation={confirmation}
          label={label}
          seconds={seconds}
          isDesktop={!!desktop}
          unavailableList={unavailableList}
          pause={pause}
          stop={stop}
        />
        {preview}
      </div>
    )
  return (
    <div className="stack recorder-settings">
      <div className="recorder-fields">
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
        <label>
          <span className="row">{camera.device === 'off' ? <VideoOff /> : <Webcam />}Camera</span>
          <select
            className="camera-device-select"
            aria-label="Camera"
            disabled={state !== 'idle'}
            value={camera.device}
            onChange={(event) => void camera.select(event.target.value)}
          >
            <option value="off">Camera off</option>
            <option value="default">Default camera</option>
            {camera.cameraList.map((device, i) => (
              <option value={device.deviceId} key={device.deviceId}>
                {device.label || 'Camera ' + (i + 1)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {camera.isOpening && <small role="status">Waiting for camera access…</small>}
      {camera.error && <p role="alert">{camera.error}</p>}
      {preview}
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
              checked={isClean && !isSavingSources}
              disabled={isSavingSources}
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
      <UploadHealthStatus />
      <RecordingOptions
        isDisabled={state !== 'idle'}
        isDesktop={!!desktop}
        isDesktopAudio={isDesktopAudio}
        isSavingSources={isSavingSources}
        onDesktopAudio={setDesktopAudio}
        onKeepSources={(isEnabled) => {
          stopTest()
          keepSources(isEnabled)
        }}
      />
      {error && <p role="alert">{error}</p>}
      <button
        className="recorder-start-button primary large"
        onClick={() => start()}
        disabled={state !== 'idle' || camera.isOpening}
      >
        <Camera />
        {state === 'saving' ? 'Saving…' : 'Choose screen & record'}
        <ChevronRight />
      </button>
      <small>
        {desktop
          ? 'Stopping uploads your video and copies an unlisted link.'
          : 'Choose another tab or window to keep the recorder out of your video. A whole screen includes everything visible.'}
      </small>
    </div>
  )
}
