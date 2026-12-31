import { queryOptions, useQuery } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import { CENTERED } from '@/lib/image-position'
import { deleteImage, uploadImage } from '@/lib/images'
import { queryClient } from '@/lib/query-client'
import { storedUser, supabase, type UserMetadata } from '@/lib/supabase'

export interface Profile {
  id: string
  email: string
  first_name: string
  last_name: string
  image_path: string | null
  /** Which part of the photo shows, see StoredImage. */
  image_position: number
}

function toProfile({ id, email = '', user_metadata }: User): Profile {
  const metadata: UserMetadata = user_metadata
  return {
    id,
    email,
    first_name: metadata.name ?? '',
    last_name: metadata.last_name ?? '',
    image_path: metadata.image_path ?? null,
    image_position: metadata.image_position ?? CENTERED,
  }
}

const profileQuery = queryOptions({
  queryKey: ['profile'],
  // Asks the server, because the stored session does not know changes from other devices.
  queryFn: async (): Promise<Profile> => {
    const { data, error } = await supabase.auth.getUser()
    if (error) throw error
    return toProfile(data.user)
  },
  // Avoids an empty picture for a moment when the app starts.
  placeholderData: () => {
    const user = storedUser()
    return user && toProfile(user)
  },
})

export const useProfile = () => useQuery(profileQuery).data

export interface ProfileChange {
  first_name: string
  last_name: string
  image_position: number
  /** A new photo, null to remove it, undefined if unchanged. */
  image?: Blob | null
}

/** Needs a connection. */
export async function saveProfile(profile: Profile, change: ProfileChange): Promise<void> {
  const { first_name, last_name, image_position, image } = change
  const newPath = image && (await uploadImage(image))
  const metadata: UserMetadata = {
    name: first_name,
    last_name,
    image_position,
    ...(newPath !== undefined && { image_path: newPath }),
  }
  const { data, error } = await supabase.auth.updateUser({ data: metadata })
  if (error) {
    if (newPath) void deleteImage(newPath)
    throw error
  }
  if (newPath !== undefined && profile.image_path) void deleteImage(profile.image_path)
  await queryClient.cancelQueries({ queryKey: profileQuery.queryKey })
  queryClient.setQueryData(profileQuery.queryKey, toProfile(data.user))
}
