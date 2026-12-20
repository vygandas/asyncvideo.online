import { desktop } from '@asyncvideo/api-client'

import { AudioLines, Video as Camera, ChevronRight, Mic, MicOff, Monitor } from 'lucide-react'
import { Controls } from './controls.organism'
import { useRecorder, type RecorderProps } from './recorder.hook'

export const Recorder = (props: RecorderProps) => {
  const { whisper } = props
  const {
    title,
    setTitle,
    mic,
    setMic,
    isClean,
    setClean,
    quality,
    setQuality,
    transcribe,
    setTranscribe,
    deviceList,
    sourceList,
    setSources,
    state,
    setState,
    label,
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
            <button key={source.id} onClick={() => start(source)}>
              <img src={source.preview} alt="" />
              <span>{source.name}</span>
            </button>
          ))}
        </div>
        <button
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
        pause={pause}
        stop={stop}
      />
    )
  return (
    <div className="stack">
      <label>
        Video title
        <input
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
            <button className="text" onClick={checkMic}>
              <AudioLines />
              Test mic
            </button>
            <div className="meter">
              <div ref={meter} />
            </div>
          </div>
          <label className="check">
            <input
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
            <label className="check" title={whisper ? '' : 'Configure WHISPER_MODEL to enable captions'}>
              <input
                type="checkbox"
                disabled={!whisper}
                checked={transcribe}
                onChange={(e) => {
                  setTranscribe(e.target.checked)
                  localStorage.setItem('speech', String(e.target.checked))
                }}
              />
              Local captions {whisper ? '' : '· model required'}
            </label>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="primary large" onClick={() => start()} disabled={state !== 'idle'}>
        <Camera />
        {state === 'saving' ? 'Saving…' : 'Choose screen & record'}
        <ChevronRight />
      </button>
      <small>Stopping uploads your video and copies an unlisted link.</small>
    </div>
  )
}
