import { fileSize } from './file-size.util'
import { message, originalPath } from '@asyncvideo/api-client'
import { desktop } from '@asyncvideo/api-client/desktop'
import type { Original } from '@asyncvideo/contracts/original.model'
import { Download } from 'lucide-react'
import { useState } from 'react'

interface OriginalFilesProps {
  id: string
  fileList: Original[]
}

const labels = { screen: 'Screen', camera: 'Camera', microphone: 'Microphone', desktop: 'Desktop audio' }

export const OriginalFiles = ({ id, fileList }: OriginalFilesProps) => {
  const [error, setError] = useState('')
  const download = async (file: Original) => {
    setError('')
    if (desktop) {
      try {
        await desktop.downloadSource(id, file.kind, file.format)
      } catch (reason) {
        setError(message(reason))
      }
      return
    }
    const link = document.createElement('a')
    link.href = '/api' + originalPath(id, file.kind)
    link.download = id + '-' + file.kind + '.' + file.format
    link.click()
  }
  return (
    <section className="private-sources">
      <h3>Original files</h3>
      <small>Only you can download these files. The watch link shares the combined video.</small>
      {fileList.map((file) => (
        <button
          key={file.kind}
          className="original-download-button text"
          onClick={() => void download(file)}
          disabled={file.received !== file.size}
          aria-label={'Download ' + labels[file.kind]}
        >
          <Download />
          {labels[file.kind]}
          <span>
            {file.received === file.size
              ? file.format.toUpperCase() + ' · ' + fileSize(file.size)
              : 'Upload incomplete'}
          </span>
        </button>
      ))}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
