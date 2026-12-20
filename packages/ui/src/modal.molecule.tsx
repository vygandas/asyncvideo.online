import { X } from 'lucide-react'
import { useEffect, useRef, useId, type ReactNode } from 'react'
interface ModalProps {
  title: string
  close: () => void
  children: ReactNode
  isBusy?: boolean
}
export const Modal = ({ title, close, children, isBusy = false }: ModalProps) => {
  const headingId = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      onCancel={(e) => {
        e.preventDefault()
        if (!isBusy) close()
      }}
    >
      <div className="row spread modalHeader">
        <h2 id={headingId}>{title}</h2>
        {!isBusy && (
          <button className="modal-close-button icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        )}
      </div>
      {children}
    </dialog>
  )
}
