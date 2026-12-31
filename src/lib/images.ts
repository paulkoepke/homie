import { queryOptions } from '@tanstack/react-query'
import { accessQuery } from '@/lib/access'
import { queryClient } from '@/lib/query-client'
import { supabase } from '@/lib/supabase'

// Named after its first use, it holds the pictures of pets and users as well.
const BUCKET = 'recipe-images'
/** Pixels of the longer side, unless a smaller size is enough. */
const MAX_SIZE = 1000
/** Lower qualities are only used for pictures that would take up more. */
const TARGET_BYTES = 150_000
const QUALITIES = [0.75, 0.65, 0.55, 0.45]

export const IMAGE_KEY = 'image'

const encode = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Image could not be encoded'))),
      'image/jpeg',
      quality,
    ),
  )

/** Scales a photo down and compresses it as JPEG, usually to less than 150 KB. Throws if it cannot be read. */
export async function shrinkImage(file: Blob, maxSize = MAX_SIZE): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not available')
    // JPEG has no transparency, it would turn black.
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    let result = await encode(canvas, QUALITIES[0])
    for (const quality of QUALITIES.slice(1)) {
      if (result.size <= TARGET_BYTES) break
      result = await encode(canvas, quality)
    }
    return result
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Every upload gets a new name, so a stored picture never changes. The folder says whose it is. */
export async function uploadImage(image: Blob): Promise<string> {
  const { household_id } = await queryClient.fetchQuery(accessQuery)
  const path = `${household_id}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, image, { contentType: 'image/jpeg' })
  if (error) throw error
  return path
}

/** Best effort: a file that is left behind takes up space but does no harm. */
export async function deleteImage(path: string): Promise<void> {
  await supabase.storage.from(BUCKET).remove([path])
  if ('caches' in window) await (await caches.open(BUCKET)).delete(`/${path}`)
}

/** The picture as an object URL. Kept on the device, so it also shows offline. */
export const imageQuery = (path: string) =>
  queryOptions({
    queryKey: [IMAGE_KEY, path],
    // Has to run offline as well, to look at the device cache.
    networkMode: 'always',
    staleTime: Infinity,
    queryFn: async () => {
      const cache = 'caches' in window ? await caches.open(BUCKET) : undefined
      const cached = await cache?.match(`/${path}`)
      if (cached) return URL.createObjectURL(await cached.blob())
      const { data, error } = await supabase.storage.from(BUCKET).download(path)
      if (error) throw error
      await cache?.put(`/${path}`, new Response(data))
      return URL.createObjectURL(data)
    },
  })

export async function clearImages(): Promise<void> {
  if ('caches' in window) await caches.delete(BUCKET)
}
