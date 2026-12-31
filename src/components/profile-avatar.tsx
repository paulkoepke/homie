import { useQuery } from '@tanstack/react-query'
import { ContactAvatar } from '@/components/contact-avatar'
import { imageQuery } from '@/lib/images'
import type { Profile } from '@/lib/profile'
import { cn } from '@/lib/utils'

/** The photo in a circle, or the initials without one. */
export function ProfileAvatar({ profile, className }: { profile: Profile; className?: string }) {
  const { image_path, image_position, first_name, last_name, email } = profile
  const image = useQuery({ ...imageQuery(image_path ?? ''), enabled: Boolean(image_path) })

  if (image_path && image.data) {
    return (
      <img
        src={image.data}
        alt=""
        className={cn('size-10 shrink-0 rounded-full object-cover', className)}
        style={{ objectPosition: `${image_position}% ${image_position}%` }}
      />
    )
  }
  // Accounts can be created without a name.
  const contact = first_name || last_name ? profile : { ...profile, first_name: email }
  return <ContactAvatar contact={contact} className={className} />
}
