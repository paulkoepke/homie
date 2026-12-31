import { ChefHat } from 'lucide-react'
import { StoredImage } from '@/components/stored-image'

/** The picture of a recipe, or a placeholder. */
export function RecipeImage(props: { path: string | null; className?: string }) {
  return <StoredImage icon={ChefHat} {...props} />
}
