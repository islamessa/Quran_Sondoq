import { Image as ImageIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from '../data/store'
import { Dialog } from './kit'

export function PhotoButton({ photoId }: { photoId: string }) {
  const { backend } = useStore()
  const [open, setOpen] = useState(false)
  const [photo, setPhoto] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (!open) return
    backend.getPhoto(photoId).then(
      (p) => setPhoto(p?.dataUrl ?? null),
      () => setPhoto(null),
    )
  }, [open, backend, photoId])
  return (
    <>
      <button type="button" className="btn small" onClick={() => setOpen(true)}>
        <ImageIcon size={16} aria-hidden="true" /> الصورة
      </button>
      {open && (
        <Dialog title="صورة التوثيق" onClose={() => setOpen(false)}>
          {photo ? (
            <img className="photo" src={photo} alt="صورة أو إيصال التفريغ" />
          ) : (
            <p>{photo === null ? 'الصورة غير موجودة.' : 'جارٍ فتح الصورة…'}</p>
          )}
        </Dialog>
      )}
    </>
  )
}
