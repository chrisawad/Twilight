import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Art'

export function Modal({ title, children, close, busy = false, className = '' }: {
  title: string; children: ReactNode; close: () => void; busy?: boolean; className?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    d.scrollTop = 0
    return () => d.close()
  }, [])
  return <dialog ref={dialog} aria-labelledby="modal-title" className={className}
    onClick={e => {
      if (busy || e.target !== e.currentTarget) return
      const r = e.currentTarget.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
    }}
    onCancel={e => { e.preventDefault(); if (!busy) close() }}>
    <div className="modal-head"><h2 id="modal-title">{title}</h2>
      <button className="circle" disabled={busy} aria-label="Close" onClick={close}><Icon name="close"/></button>
    </div>
    {children}
  </dialog>
}
