import { message } from '@asyncvideo/api-client'
import { Plus } from 'lucide-react'
import { Modal } from './modal.molecule'
interface UploadProps {
  save: (blob: Blob, title: string) => Promise<void>
  close: () => void
  notify: (text: string) => void
}
export const UploadVideo = ({ save, close, notify }: UploadProps) => (
  <Modal title="Upload video" close={close}>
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
              close()
              notify(message(err))
            })
        }}
      />
    </label>
  </Modal>
)
