import { colorIndex, type Contact, initials } from '@/lib/contact'
import { cn } from '@/lib/utils'

const colors = [
  'bg-red-200 text-red-900',
  'bg-orange-200 text-orange-900',
  'bg-amber-200 text-amber-900',
  'bg-lime-200 text-lime-900',
  'bg-teal-200 text-teal-900',
  'bg-sky-200 text-sky-900',
  'bg-violet-200 text-violet-900',
  'bg-pink-200 text-pink-900',
]

type AvatarContact = Pick<Contact, 'id' | 'first_name' | 'last_name'>

interface ContactAvatarProps {
  contact: AvatarContact
  className?: string
}

/** The initials in a circle, always in the same color for a contact. */
export function ContactAvatar({ contact, className }: ContactAvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold',
        colors[colorIndex(contact.id, colors.length)],
        className,
      )}
    >
      {initials(contact)}
    </span>
  )
}
