import { queryOptions, useMutation } from '@tanstack/react-query'
import { deleteImage, uploadImage } from '@/lib/images'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { applyPetChange, type Pet, type PetChange } from '@/lib/pet'
import { queryClient } from '@/lib/query-client'
import { supabase } from '@/lib/supabase'

export const PETS_KEY = ['pets']

/** The app shows one pet with all its weights, treatments and vaccinations, the database could hold more. */
export const petsQuery = queryOptions({
  queryKey: PETS_KEY,
  queryFn: async (): Promise<Pet[]> => {
    const { data } = await supabase
      .from('pets')
      .select('*, pet_weights (*), pet_treatments (*), pet_vaccinations (*)')
      .order('created_at')
      .throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<PetChange>(PETS_KEY).reduce(applyPetChange, data)
  },
})

async function sendChange(change: PetChange): Promise<void> {
  switch (change.type) {
    case 'save':
      await supabase.from('pets').upsert(change.pet).throwOnError()
      break
    case 'delete': {
      const { data } = await supabase
        .from('pets')
        .delete()
        .eq('id', change.id)
        .select('image_path')
        .throwOnError()
      for (const { image_path } of data) if (image_path) void deleteImage(image_path)
      break
    }
    case 'add-weight':
      // Ignoring duplicates makes it safe to send a change twice.
      await supabase
        .from('pet_weights')
        .upsert(change.weight, { onConflict: 'id', ignoreDuplicates: true })
        .throwOnError()
      break
    case 'delete-weight':
      await supabase.from('pet_weights').delete().eq('id', change.id).throwOnError()
      break
    case 'save-treatment':
      await supabase.from('pet_treatments').upsert(change.treatment).throwOnError()
      break
    case 'delete-treatment':
      await supabase.from('pet_treatments').delete().eq('id', change.id).throwOnError()
      break
    case 'save-vaccination':
      await supabase.from('pet_vaccinations').upsert(change.vaccination).throwOnError()
      break
    case 'delete-vaccination':
      await supabase.from('pet_vaccinations').delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({ key: PETS_KEY, applyChange: applyPetChange, sendChange })

/** Changes the pets. Shows at once and is sent when there is a connection. */
export function useChangePets() {
  return useMutation<void, Error, PetChange>({ mutationKey: PETS_KEY })
}

interface PetPhoto {
  id: string
  /** Null removes the photo. */
  image: Blob | null
  oldPath: string | null
}

/** Replaces the photo of a pet. Unlike other changes, this needs a connection. */
export function useSavePetPhoto() {
  return useMutation({
    // Waits until a new pet has been sent.
    scope: { id: PETS_KEY[0] },
    mutationFn: async ({ id, image, oldPath }: PetPhoto) => {
      const newPath = image && (await uploadImage(image))
      try {
        // Fails if someone deleted the pet meanwhile.
        await supabase
          .from('pets')
          .update({ image_path: newPath })
          .eq('id', id)
          .select('id')
          .single()
          .throwOnError()
      } catch (error) {
        if (newPath) void deleteImage(newPath)
        throw error
      }
      if (oldPath) void deleteImage(oldPath)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PETS_KEY }),
  })
}
