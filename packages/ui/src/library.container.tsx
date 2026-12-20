import { type Connection } from '@asyncvideo/api-client/connection.interface'
import { desktop } from '@asyncvideo/api-client/desktop'
import { api, copy, message, watchPath } from '@asyncvideo/api-client'

import type { Brand } from '@asyncvideo/contracts/brand.model'
import type { User } from '@asyncvideo/contracts/user.model'
import type { Video } from '@asyncvideo/contracts/video.model'
import {
  Video as Camera,
  Check,
  ExternalLink,
  Film,
  LogOut,
  MonitorPlay,
  Plus,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Analytics } from './analytics.container'
import { Branding } from './branding.container'
import { Empty } from './empty.molecule'
import { Logo } from './logo.atom'
import { Modal } from './modal.molecule'
import { Sidebar } from './sidebar.container'
import { Filters } from './filters.organism'
import { PendingUpload } from './pending-upload.molecule'
import { RecorderPreferences } from './preferences.container'
import { dashboardApi } from './state/dashboard.api'
import { VideoCard } from './video-card.organism'
import { VideoSettings } from './video-settings.container'

import { Admin } from './admin.container'
import { download, useOutbox } from './outbox.hook'
import { Recorder } from './recorder.container'

interface Props {
  user: User
  brand: Brand
  setBrand: (brand: Brand) => void
  connection: Connection
  logout: () => void
}
export const Library = ({ user, brand, setBrand, connection, logout }: Props) => {
  const [page, setPage] = useState('My videos')
  const {
    data: videoList = [],
    isSuccess: isReady,
    refetch,
    error,
  } = dashboardApi.useVideosQuery(undefined, { pollingInterval: 90000 })
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('Newest')
  const [isGrid, setGrid] = useState(!desktop)
  const [isRecorderOpen, setRecord] = useState(!!desktop)
  const [edit, setEdit] = useState<Video>()
  const [isBusy, setBusy] = useState(false)
  const [isUploadOpen, setUpload] = useState(false)
  const timer = useRef<number>(0)
  const notify = (text: string) => {
    clearTimeout(timer.current)
    setToast(text)
    timer.current = window.setTimeout(() => setToast(''), 4500)
  }
  const refresh = async () => {
    await refetch()
  }

  const outbox = useOutbox(connection.server, user.id, refresh, notify)
  const save = async (blob: Blob, title: string, isTranscribing = false) => {
    await outbox.enqueue(blob, title, isTranscribing)
    setRecord(false)
    setUpload(false)
    setPage('My videos')
  }
  const resultList = videoList.filter(
    (v) =>
      !outbox.pendingList.some((j) => j.id === v.id) &&
      v.title.toLowerCase().includes(search.toLowerCase()),
  )
  if (sort === 'Oldest') resultList.reverse()
  if (sort === 'Most played') resultList.sort((a, b) => b.views - a.views)
  useEffect(
    () =>
      desktop?.onShortcut((command) => {
        if (command === 'show') setRecord(true)
      }),
    [],
  )
  const open = (video: Video) => {
    if (video.status !== 'ready') return
    if (desktop) void desktop.open(watchPath(video))
    if (!desktop) window.open(watchPath(video), '_blank', 'noopener')
  }
  const actions = (
    <div className="row actions">
      <button className="video-upload-button" onClick={() => setUpload(true)}>
        <Upload />
        Upload
      </button>
      <button className="video-record-button primary" onClick={() => setRecord(true)}>
        <Camera />
        New recording
      </button>
    </div>
  )
  return (
    <div className={desktop ? 'desktop' : 'workspace'}>
      {desktop ? (
        <header className="row spread">
          <Logo />
          <div className="row">
            <RecorderPreferences isBusy={isBusy} />
            <button
              aria-label="Open workspace"
              title={connection.server}
              className="open-workspace-button icon"
              onClick={() => desktop?.open('/')}
            >
              <ExternalLink />
            </button>
            <button
              className="recorder-disconnect-button icon"
              aria-label="Disconnect"
              disabled={isBusy}
              onClick={logout}
            >
              <LogOut />
            </button>
          </div>
        </header>
      ) : (
        <Sidebar
          brand={brand}
          user={user}
          page={page}
          onLogout={logout}
          onNavigate={(title) => {
            setPage(title)
            void refresh()
          }}
        />
      )}
      <main>
        {error && <p role="alert">Could not refresh the video library.</p>}
        {desktop ? (
          <>
            <small className="server">
              {user.email} · {connection.server}
            </small>
            {!connection.isPersistent && (
              <small>Keyring unavailable. The key is kept for this session only.</small>
            )}
            <div className="switch">
              <button
                disabled={isBusy}
                className={'recorder-tab-button ' + (isRecorderOpen ? 'selected' : '')}
                onClick={() => setRecord(true)}
              >
                <MonitorPlay />
                Recorder
              </button>
              <button
                disabled={isBusy}
                className={'library-tab-button ' + (!isRecorderOpen ? 'selected' : '')}
                onClick={() => setRecord(false)}
              >
                <Film />
                My videos
              </button>
            </div>
            {isRecorderOpen && (
              <Recorder
                isWhisperAvailable={connection.isWhisperAvailable}
                onBusy={setBusy}
                save={save}
              />
            )}
          </>
        ) : (
          <div className="row spread pageTop">
            <h1>{page}</h1>
            {page === 'My videos' && actions}
          </div>
        )}
        {(!desktop || !isRecorderOpen) && page === 'My videos' ? (
          <>
            <Filters
              search={search}
              sort={sort}
              isGrid={isGrid}
              isCompact={!!desktop}
              onSearch={setSearch}
              onGrid={setGrid}
              onSort={setSort}
            />
            {outbox.pendingList.map((job) => {
              const progress = outbox.progress[job.id] || 'Starting…'
              const isPaused = !/^(Starting|Uploading|Connecting|Processing)/.test(progress)
              return (
                <PendingUpload
                  key={job.id}
                  title={job.title}
                  progress={progress}
                  isPaused={isPaused}
                  onDownload={() => download(job)}
                  onRetry={() => void outbox.retry(job)}
                  onDiscard={() => {
                    if (confirm('Remove this local copy and stop retrying?'))
                      void outbox.remove(job.id).catch((error) => notify(message(error)))
                  }}
                />
              )
            })}
            {!resultList.length && !outbox.pendingList.length && isReady && (
              <Empty isSearch={!!search} />
            )}
            <div className={isGrid ? 'grid' : 'rows'}>
              {resultList.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  isCompact={!!desktop}
                  onPlay={() => open(video)}
                  onCopy={() =>
                    void copy(connection.server + watchPath(video))
                      .then(() => notify('Link copied'))
                      .catch(() => notify('Allow clipboard access to copy this link'))
                  }
                  onEdit={() => setEdit(video)}
                  onRetry={() =>
                    void api('/videos/' + video.id + '/retry', 'POST')
                      .then(refresh)
                      .catch((e) => notify(message(e)))
                  }
                />
              ))}
            </div>
          </>
        ) : page === 'Analytics' ? (
          <Analytics videoList={videoList} />
        ) : page === 'Branding' ? (
          <Branding brand={brand} update={setBrand} notify={notify} />
        ) : page !== 'My videos' ? (
          <Admin key={page} page={page} user={user} notify={notify} />
        ) : null}
      </main>
      {edit && (
        <VideoSettings
          video={edit}
          done={() => {
            setEdit(undefined)
            void refresh()
          }}
        />
      )}
      {!desktop && isRecorderOpen && (
        <Modal title="New recording" isBusy={isBusy} close={() => setRecord(false)}>
          <Recorder isWhisperAvailable={false} onBusy={setBusy} save={save} />
        </Modal>
      )}
      {isUploadOpen && (
        <Modal title="Upload video" close={() => setUpload(false)}>
          <label className="drop">
            <Plus />
            Choose a video<small>MP4, MOV or WebM · unlisted link</small>
            <input
              className="upload-file-input"
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f)
                  void save(f, f.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Video').catch((err) => {
                    setUpload(false)
                    notify(message(err))
                  })
              }}
            />
          </label>
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          <Check />
          {toast}
        </div>
      )}
    </div>
  )
}
