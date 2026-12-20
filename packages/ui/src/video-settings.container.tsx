import { api, editVideo, message } from '@asyncvideo/api-client'

import { videoSchema, type Video } from '@asyncvideo/contracts/video.model'
import { LockKeyhole, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { OriginalFiles } from './original-files.container'
import { Modal } from './modal.molecule'

interface VideoSettingsProps {
  video: Video
  done: () => void
}
export const VideoSettings = ({ video, done }: VideoSettingsProps) => {
  const [access, setAccess] = useState(video.access)
  const [error, setError] = useState('')
  const [title, setTitle] = useState(video.title)
  const [password, setPassword] = useState('')
  const change = async (
    method: 'PATCH' | 'DELETE',
    body?: import('@asyncvideo/contracts/video-change.type').VideoChange,
  ) => {
    try {
      if (body) await editVideo(video.id, body)
      if (!body) await api('/videos/' + video.id, method)
      done()
    } catch (e) {
      setError(message(e))
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void change('PATCH', access === 'password' ? { access, password } : { access })
  }
  return (
    <Modal title="Manage video" close={done}>
      <div className="stack">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void change('PATCH', { title })
          }}
        >
          <label>
            Video title
            <div className="row">
              <input
                className="video-title-input"
                value={title}
                required
                maxLength={150}
                onChange={(e) => setTitle(e.target.value)}
              />
              <button className="video-rename-button" disabled={video.title === title}>
                Rename
              </button>
            </div>
          </label>
        </form>
        {!!video.originalList?.length && <OriginalFiles id={video.id} fileList={video.originalList} />}
        <form className="stack" onSubmit={submit}>
          <label>
            Who can watch
            <select
              className="video-access-select"
              value={access}
              onChange={(e) => setAccess(videoSchema.shape.access.parse(e.target.value))}
            >
              <option value="unlisted">Anyone with the link</option>
              <option value="password">Anyone with the password</option>
              <option value="private">Only me</option>
            </select>
          </label>
          {access === 'password' && (
            <input
              className="video-password-input"
              type="password"
              placeholder="New password · 8 characters minimum"
              minLength={8}
              required
              maxLength={256}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
          <small>Saving revokes the existing link. A new one is created for shared videos.</small>
          <button className="video-access-save-button primary">
            {access === video.access ? 'Replace link' : 'Save access'}
          </button>
        </form>
        {video.access !== 'private' && (
          <button className="video-revoke-button" onClick={() => change('PATCH', { access: 'private' })}>
            <LockKeyhole />
            Revoke link & make private
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          className="video-delete-button delete"
          onClick={() => {
            if (confirm('Permanently delete this video, its original files and analytics?'))
              void change('DELETE')
          }}
        >
          <Trash2 />
          Delete video
        </button>
      </div>
    </Modal>
  )
}
