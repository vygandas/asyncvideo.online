import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
interface ModalProps {
  title: string
  close: () => void
  children: ReactNode
  isBusy?: boolean
}
export const Modal = ({ title, close, children, isBusy = false }: ModalProps) => {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (!isBusy) close()
      }}
    >
      <div className="row spread modalHeader">
        <h2>{title}</h2>
        {!isBusy && (
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        )}
      </div>
      {children}
    </dialog>
  )
}
