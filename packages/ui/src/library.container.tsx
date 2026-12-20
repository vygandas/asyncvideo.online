import { filterVideos } from './filter-videos.util'
import { type Connection } from '@asyncvideo/api-client/connection.interface'
import { desktop } from '@asyncvideo/api-client/desktop'
import { api, copy, message, watchPath } from '@asyncvideo/api-client'

import type { Brand } from '@asyncvideo/contracts/brand.model'
import type { User } from '@asyncvideo/contracts/user.model'
import type { Video } from '@asyncvideo/contracts/video.model'
import { Video as Camera, Check, Upload } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Analytics } from './analytics.container'
import { Branding } from './branding.container'
import { Empty } from './empty.molecule'
import { Modal } from './modal.molecule'
import { Sidebar } from './sidebar.container'
import { Filters } from './filters.organism'
import { PendingUpload } from './pending-upload.molecule'
import { DesktopHeader } from './desktop-header.container'
import { dashboardApi } from './state/dashboard.api'
import { VideoCard } from './video-card.organism'
import { VideoSettings } from './video-settings.container'

import { UploadHealthStatus } from './upload-health.container'
import { UploadVideo } from './upload.container'
import { Admin } from './admin.container'
import { download, useOutbox } from './outbox.hook'
import type { CaptureReport } from './capture-report.interface'
import type { RecordedSource } from './recorded-source.interface'
import { Recorder } from './recorder.container'
import { Recovery } from './recovery.container'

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
  useEffect(() => () => clearTimeout(timer.current), [])
  const refresh = async () => {
    await refetch()
  }

  const outbox = useOutbox(connection.server, user.id, refresh, notify)
  const isUpdateBlocked = isBusy || isUploadOpen || outbox.isBusy
  const reportFailure = useEffectEvent((reason: unknown) => notify(message(reason)))
  useEffect(() => {
    void desktop?.updateBusy(isUpdateBlocked).catch(reportFailure)
  }, [isUpdateBlocked])
  const cancelUpload = (id: string) => {
    if (
      !confirm(
        'Cancel the unfinished upload and release its server storage? Local files will stay on this device.',
      )
    )
      return
    void outbox.cancel(id).catch((reason) => notify(message(reason)))
  }
  const recorderProps = { scope: connection.server + ':' + user.id, draftScope: outbox.scope, notify }
  const save = async (
    blob: Blob,
    title: string,
    isTranscribing = false,
    originalList: RecordedSource[] = [],
    report?: CaptureReport,
  ) => {
    await outbox.enqueue(blob, title, isTranscribing, originalList, report)
    setRecord(false)
    setUpload(false)
    setPage('My videos')
  }
  const resultList = filterVideos(
    videoList,
    outbox.pendingList.filter((job) => !job.warning).map((job) => job.id),
    search,
    sort,
  )
  useEffect(
    () =>
      desktop?.onShortcut((command) => {
        if (command === 'show') setRecord(true)
      }),
    [],
  )
  const open = (video: Video) => {
    if (video.status !== 'ready') return
    if (desktop) void desktop.open(watchPath(video)).catch((error) => notify(message(error)))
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
        <DesktopHeader
          email={user.email}
          connection={connection}
          isBusy={isBusy}
          isRecorderOpen={isRecorderOpen}
          onLogout={logout}
          onChange={setRecord}
          notify={notify}
        />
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
        {!isBusy && page === 'My videos' && <Recovery key={outbox.scope} scope={outbox.scope} />}
        {desktop ? (
          <>
            {isRecorderOpen && (
              <Recorder
                {...recorderProps}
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
            <UploadHealthStatus />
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
              const isPaused =
                !!job.warning ||
                !/^(Starting|Uploading|Connecting|Processing|Checking playback)/.test(progress)
              return (
                <div key={job.id} className="pending-recording">
                  <PendingUpload
                    title={job.title}
                    progress={progress}
                    warning={job.warning}
                    isDownloadable={job.blob.size > 0}
                    isPaused={isPaused}
                    onDownload={() => download(job)}
                    onRetry={() => void outbox.retry(job)}
                    onCancel={
                      !job.warning &&
                      videoList.some((item) => item.id === job.id && item.status === 'uploading')
                        ? () => cancelUpload(job.id)
                        : undefined
                    }
                    onDiscard={() => {
                      if (
                        confirm(
                          'Discard this local recording and its source files? This will not cancel an unfinished upload on the server.',
                        )
                      )
                        void outbox.remove(job.id).catch((error) => notify(message(error)))
                    }}
                  />
                  {isPaused &&
                    job.originalList?.map((source) => (
                      <button
                        className="pending-source-button text"
                        key={source.kind}
                        onClick={() => download(job, source)}
                      >
                        Save {source.kind}
                      </button>
                    ))}
                </div>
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
                  onCancel={video.status === 'uploading' ? () => cancelUpload(video.id) : undefined}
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
          video={videoList.find((item) => item.id === edit.id) ?? edit}
          done={() => {
            setEdit(undefined)
            void refresh()
          }}
        />
      )}
      {!desktop && isRecorderOpen && (
        <Modal title="New recording" isBusy={isBusy} close={() => setRecord(false)}>
          <Recorder {...recorderProps} isWhisperAvailable={false} onBusy={setBusy} save={save} />
        </Modal>
      )}
      {isUploadOpen && <UploadVideo save={save} close={() => setUpload(false)} notify={notify} />}
      {toast && (
        <div role="status" className="toast">
          <Check />
          {toast}
        </div>
      )}
    </div>
  )
}
