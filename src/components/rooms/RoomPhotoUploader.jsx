import React, { useRef, useState } from 'react'
import { UploadCloud, Star, Trash2, Loader2, Link2, AlertCircle, GripVertical, ImageOff } from 'lucide-react'
import roomsService from '../../services/roomsService'
import { resolvePhotoUrl } from '../../utils/photoUrl'

const MAX_PHOTOS = 12
const MAX_SOURCE_BYTES = 25 * 1024 * 1024
const MAX_EDGE = 1920

/** Shrinks a photo to at most 1920px on the long edge and re-encodes it as JPEG (or PNG if it has transparency). */
async function prepareImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error(`${file.name}: this image format isn't supported. Use JPEG, PNG or WebP.`)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const keepPng = file.type === 'image/png' && file.size < 1.5 * 1024 * 1024
  if (!keepPng) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
  }
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close?.()
  return canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', 0.85)
}

/**
 * Room photo manager: drop or pick several photos, they're resized in the browser and uploaded,
 * then can be reordered by dragging. The first photo is the cover shown on the board and in the app.
 */
export default function RoomPhotoUploader({ images, onChange }) {
  const inputRef = useRef(null)
  const [pending, setPending] = useState([]) // [{ id, preview }]
  const [dragOver, setDragOver] = useState(false)
  const [dragIndex, setDragIndex] = useState(null)
  const [errors, setErrors] = useState([])
  const [broken, setBroken] = useState({})
  const [showLink, setShowLink] = useState(false)
  const [link, setLink] = useState('')

  const room = MAX_PHOTOS - images.length - pending.length

  const addFiles = async (fileList) => {
    const files = [...fileList].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    const problems = []
    if (!files.length) return
    if (files.length > room) problems.push(`You can add ${Math.max(room, 0)} more photo${room === 1 ? '' : 's'} (${MAX_PHOTOS} max).`)
    const batch = files.slice(0, Math.max(room, 0))

    const items = batch.map((f) => ({ id: `${Date.now()}-${Math.random()}`, file: f, preview: URL.createObjectURL(f) }))
    setPending((p) => [...p, ...items])

    const uploaded = []
    for (const item of items) {
      try {
        if (item.file.size > MAX_SOURCE_BYTES) throw new Error(`${item.file.name} is larger than 25 MB.`)
        const dataUrl = await prepareImage(item.file)
        const res = await roomsService.uploadPhoto(dataUrl)
        if (!res?.url) throw new Error(`${item.file.name} could not be uploaded.`)
        uploaded.push(res.url)
      } catch (err) {
        problems.push(err.message || `${item.file.name} could not be uploaded.`)
      } finally {
        URL.revokeObjectURL(item.preview)
        setPending((p) => p.filter((x) => x.id !== item.id))
      }
    }
    if (uploaded.length) onChange((prev) => [...prev, ...uploaded.filter((u) => !prev.includes(u))])
    setErrors(problems)
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files)
  }

  const move = (from, to) => {
    if (from === to || from == null) return
    onChange((prev) => {
      const copy = [...prev]
      const [picked] = copy.splice(from, 1)
      copy.splice(to, 0, picked)
      return copy
    })
  }

  const addLink = (e) => {
    e.preventDefault()
    const url = link.trim()
    if (!/^https:\/\//i.test(url)) {
      setErrors(['Photo links must start with https://'])
      return
    }
    if (images.length >= MAX_PHOTOS) return
    onChange((prev) => (prev.includes(url) ? prev : [...prev, url]))
    setLink('')
    setShowLink(false)
    setErrors([])
  }

  return (
    <div className="space-y-3">
      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          if (e.dataTransfer.types.includes('Files')) setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        aria-disabled={room <= 0}
        className={`rounded-xl border-2 border-dashed px-4 py-6 text-center transition cursor-pointer outline-none focus-visible:ring-4 focus-visible:ring-[#0B1F3A]/10 ${
          dragOver ? 'border-[#0B1F3A] bg-[#0B1F3A]/[0.03]' : 'border-[#CBD5E1] hover:border-[#94A3B8] bg-[#F8FAFC]'
        } ${room <= 0 ? 'opacity-50 pointer-events-none' : ''}`}
      >
        <UploadCloud className="w-6 h-6 text-[#64748B] mx-auto" />
        <p className="mt-2 text-sm font-semibold text-[#0B1F3A]">
          Drop photos here or <span className="underline underline-offset-2">browse</span>
        </p>
        <p className="text-xs text-[#94A3B8] mt-0.5">JPEG, PNG or WebP · up to {MAX_PHOTOS} photos · large photos are resized for you</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {errors.length > 0 && (
        <div className="rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-700 space-y-0.5">
          {errors.map((m) => (
            <p key={m} className="flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
              {m}
            </p>
          ))}
        </div>
      )}

      {/* Photos */}
      {(images.length > 0 || pending.length > 0) && (
        <>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {images.map((url, i) => (
              <div
                key={url}
                draggable
                onDragStart={() => setDragIndex(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  move(dragIndex, i)
                  setDragIndex(null)
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`group relative aspect-[4/3] rounded-lg overflow-hidden bg-[#F1F5F9] ring-2 transition ${
                  i === 0 ? 'ring-[#C9A227]' : 'ring-transparent'
                } ${dragIndex === i ? 'opacity-40' : ''}`}
              >
                {broken[url] ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-1 px-2 text-center text-[11px] text-[#64748B]">
                    <ImageOff className="w-5 h-5 text-[#94A3B8]" />
                    Can’t load this photo
                  </div>
                ) : (
                  <img
                    src={resolvePhotoUrl(url)}
                    alt={`Room photo ${i + 1}`}
                    className="w-full h-full object-cover"
                    draggable={false}
                    onError={() => {
                      console.warn('Room photo failed to load:', resolvePhotoUrl(url))
                      setBroken((b) => ({ ...b, [url]: true }))
                    }}
                  />
                )}
                {i === 0 && (
                  <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#C9A227] text-[#0B1F3A] text-[10px] font-bold">
                    <Star className="w-3 h-3 fill-current" /> Cover
                  </span>
                )}
                <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-grab">
                  <GripVertical className="w-3.5 h-3.5" />
                </span>
                <div className="absolute inset-x-0 bottom-0 p-1.5 flex justify-end gap-1 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  {i !== 0 && (
                    <button
                      type="button"
                      onClick={() => move(i, 0)}
                      className="h-7 px-2 rounded-md bg-white/95 text-[11px] font-semibold text-[#0B1F3A] cursor-pointer"
                    >
                      Make cover
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onChange((prev) => prev.filter((u) => u !== url))}
                    aria-label={`Remove photo ${i + 1}`}
                    className="h-7 w-7 rounded-md bg-white/95 text-red-600 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {pending.map((p) => (
              <div key={p.id} className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#F1F5F9]">
                <img src={p.preview} alt="" className="w-full h-full object-cover opacity-50" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-[#0B1F3A] animate-spin" />
                </div>
              </div>
            ))}
          </div>
          {images.length > 1 && <p className="text-xs text-[#94A3B8]">Drag photos to reorder. The first one is the cover.</p>}
        </>
      )}

      {/* Link option */}
      {showLink ? (
        <div className="flex gap-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addLink(e)}
            placeholder="https://…"
            autoFocus
            className="flex-1 h-9 px-3 rounded-lg border border-[#E5E7EB] text-sm outline-none focus:border-[#0B1F3A]"
          />
          <button type="button" onClick={addLink} className="h-9 px-3 rounded-lg bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer">
            Add
          </button>
          <button
            type="button"
            onClick={() => setShowLink(false)}
            className="h-9 px-3 rounded-lg text-sm font-semibold text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowLink(true)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" /> Add a photo from a link instead
        </button>
      )}
    </div>
  )
}
