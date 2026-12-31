import { ImageIcon, ImagePlus } from 'lucide-react'
import { type ChangeEvent, useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { ImagePositionField } from '@/components/image-position-field'
import { StoredImage } from '@/components/stored-image'
import { Button } from '@/components/ui/button'
import { CENTERED } from '@/lib/image-position'
import { shrinkImage } from '@/lib/images'

interface ImageFieldProps {
  /** The picture that is already stored. */
  path: string | null
  /** A newly chosen picture, null after removing it, undefined if unchanged. */
  value: Blob | null | undefined
  onChange: (value: Blob | null) => void
  /** Which part of the picture shows, see StoredImage. */
  position?: number
  /** With this, the visible part can be chosen. */
  onChangePosition?: (position: number) => void
  /** Shows the picture as a circle. */
  round?: boolean
  /** Pixels of the longer side, see shrinkImage. */
  maxSize?: number
}

export function ImageField({
  path,
  value,
  onChange,
  position = CENTERED,
  onChangePosition,
  round,
  maxSize,
}: ImageFieldProps) {
  const [failed, setFailed] = useState(false)
  const [preview, setPreview] = useState<string>()

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setFailed(false)
    try {
      const image = await shrinkImage(file, maxSize)
      if (preview) URL.revokeObjectURL(preview)
      setPreview(URL.createObjectURL(image))
      onChange(image)
      onChangePosition?.(CENTERED)
    } catch {
      setFailed(true)
    }
    // Allows choosing the same file again.
    input.value = ''
  }

  const hasImage = value ? true : value === undefined && path !== null
  const frame = round ? 'mx-auto size-40 rounded-full' : 'aspect-3/2 w-full rounded-xl'
  const picture = value ? (
    <img
      src={preview}
      alt=""
      className={`${frame} object-cover`}
      style={{ objectPosition: `${position}% ${position}%` }}
    />
  ) : (
    <StoredImage icon={ImageIcon} path={path} className={frame} position={position} />
  )

  return (
    <div className="grid gap-2">
      {hasImage &&
        (onChangePosition ? (
          <ImagePositionField value={position} onChange={onChangePosition}>
            {picture}
          </ImagePositionField>
        ) : (
          picture
        ))}
      <div className="flex gap-2">
        <Button asChild variant="outline" className="h-11 flex-1">
          <label className="cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
            <ImagePlus aria-hidden />
            {hasImage ? 'Bild ändern' : 'Bild hinzufügen'}
            <input type="file" accept="image/*" className="sr-only" onChange={handleFile} />
          </label>
        </Button>
        {hasImage && (
          <Button type="button" variant="outline" className="h-11" onClick={() => onChange(null)}>
            Bild entfernen
          </Button>
        )}
      </div>
      {failed && <ErrorText>Dieses Bild kann nicht gelesen werden.</ErrorText>}
    </div>
  )
}
