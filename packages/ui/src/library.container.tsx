import { api, copy, desktop, message, watchPath, type Connection } from '@asyncvideo/api-client'

import type { Brand, User, Video } from '@asyncvideo/contracts'
import {
  BarChart3,
  Video as Camera,
  Check,
  ChevronDown,
  Clapperboard,
  Download,
  ExternalLink,
  Film,
  KeyRound,
  LayoutGrid,
  List,
  LogOut,
  MonitorPlay,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Analytics } from './analytics.container'
import { Branding } from './branding.container'
import { Empty } from './empty.molecule'
import { Logo } from './logo.atom'
import { Modal } from './modal.molecule'
import { SourceLink } from './source-link.atom'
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
  useEffect(() => {
    if (error) notify('Could not refresh the video library')
  }, [error])
  const outbox = useOutbox(connection.server, user.id, refresh, notify)
  const save = async (blob: Blob, title: string, transcribe = false) => {
    await outbox.enqueue(blob, title, transcribe)
    setRecord(false)
    setUpload(false)
    setPage('My videos')
  }
  const navigationList = [
    ['My videos', Clapperboard],
    ['Analytics', BarChart3],
    ['API keys', KeyRound],
    ...(user.admin
      ? ([
          ['Users', Users],
          ['Branding', Palette],
        ] as const)
      : []),
  ] as const
  const resultList = videoList.filter(
    (v) =>
      !outbox.pendingList.some((j) => j.id === v.id) &&
      v.title.toLowerCase().includes(search.toLowerCase()),
  )
  if (sort === 'Oldest') resultList.reverse()
  if (sort === 'Most played') resultList.sort((a, b) => b.views - a.views)
  const open = (video: Video) => {
    if (video.status !== 'ready') return
    if (desktop) void desktop.open(watchPath(video))
    if (!desktop) window.open(watchPath(video), '_blank', 'noopener')
  }
  const actions = (
    <div className="row actions">
      <button onClick={() => setUpload(true)}>
        <Upload />
        Upload
      </button>
      <button className="primary" onClick={() => setRecord(true)}>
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
            <button
              aria-label="Open workspace"
              title={connection.server}
              className="icon"
              onClick={() => desktop?.open('/')}
            >
              <ExternalLink />
            </button>
            <button className="icon" aria-label="Disconnect" disabled={isBusy} onClick={logout}>
              <LogOut />
            </button>
          </div>
        </header>
      ) : (
        <aside>
          <Logo />
          <nav>
            {navigationList.map(([title, Icon], index) => (
              <div key={title}>
                {index === 0 && <small>Workspace</small>}
                {index === 2 && <small>Settings</small>}
                <button
                  className={page === title ? 'active' : ''}
                  onClick={() => {
                    setPage(title)
                    void refresh()
                  }}
                >
                  <Icon />
                  {title}
                </button>
              </div>
            ))}
          </nav>
          <div className="foot">
            <SourceLink brand={brand} />
            <div className="account row">
              <span className="avatar">{user.email[0]}</span>
              <div className="grow">
                <strong title={user.email}>{user.email}</strong>
                <small>{user.admin ? 'Administrator' : 'Member'}</small>
              </div>
              <button className="icon" title="Sign out" aria-label="Sign out" onClick={logout}>
                <LogOut />
              </button>
            </div>
          </div>
        </aside>
      )}
      <main>
        {desktop ? (
          <>
            <small className="server">
              {user.email} · {connection.server}
            </small>
            {!connection.persistent && (
              <small>Keyring unavailable. The key is kept for this session only.</small>
            )}
            <div className="switch">
              <button
                disabled={isBusy}
                className={isRecorderOpen ? 'selected' : ''}
                onClick={() => setRecord(true)}
              >
                <MonitorPlay />
                Recorder
              </button>
              <button
                disabled={isBusy}
                className={!isRecorderOpen ? 'selected' : ''}
                onClick={() => setRecord(false)}
              >
                <Film />
                My videos
              </button>
            </div>
            {isRecorderOpen && <Recorder whisper={connection.whisper} onBusy={setBusy} save={save} />}
          </>
        ) : (
          <div className="row spread pageTop">
            <h1>{page}</h1>
            {page === 'My videos' && actions}
          </div>
        )}
        {(!desktop || !isRecorderOpen) && page === 'My videos' ? (
          <>
            <div className="row spread filters">
              <div className="search">
                <Search />
                <input
                  placeholder="Search videos"
                  aria-label="Search videos"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="row">
                <label className="sort">
                  <select
                    aria-label="Sort videos"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option>Newest</option>
                    <option>Oldest</option>
                    <option>Most played</option>
                  </select>
                  <ChevronDown />
                </label>
                {!desktop && (
                  <div className="switch">
                    <button
                      aria-label="Grid view"
                      className={isGrid ? 'selected' : ''}
                      onClick={() => setGrid(true)}
                    >
                      <LayoutGrid />
                    </button>
                    <button
                      aria-label="List view"
                      className={!isGrid ? 'selected' : ''}
                      onClick={() => setGrid(false)}
                    >
                      <List />
                    </button>
                  </div>
                )}
              </div>
            </div>
            {outbox.pendingList.map((job) => {
              const progress = outbox.progress[job.id] || 'Starting…'
              const isPaused = !/^(Starting|Uploading|Connecting|Processing)/.test(progress)
              return (
                <div className="line panel pending" key={job.id}>
                  <Upload />
                  <div className="grow">
                    {job.title}
                    <small>{progress}</small>
                  </div>
                  <button className="icon" aria-label="Save local copy" onClick={() => download(job)}>
                    <Download />
                  </button>
                  {isPaused && (
                    <>
                      <button
                        className="icon"
                        aria-label="Retry upload"
                        onClick={() => outbox.retry(job)}
                      >
                        <RefreshCw />
                      </button>
                      <button
                        className="icon"
                        aria-label="Discard local copy"
                        onClick={() => {
                          if (confirm('Remove this local copy and stop retrying?'))
                            void outbox.remove(job.id)
                        }}
                      >
                        <X />
                      </button>
                    </>
                  )}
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
          <Recorder whisper={false} onBusy={setBusy} save={save} />
        </Modal>
      )}
      {isUploadOpen && (
        <Modal title="Upload video" close={() => setUpload(false)}>
          <label className="drop">
            <Plus />
            Choose a video<small>MP4, MOV or WebM · unlisted link</small>
            <input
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
