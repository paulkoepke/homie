import { UserRound } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Link } from 'react-router'
import { settingsItem } from '@/components/nav-items'
import { ProfileAvatar } from '@/components/profile-avatar'
import { useProfile } from '@/lib/profile'

const items = [{ to: '/profile', label: 'Profil', icon: UserRound }, settingsItem]

/** The signed-in user as a round picture that opens a menu. */
export function UserMenu() {
  const profile = useProfile()
  if (!profile) return null

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label="Profil und Einstellungen"
        className="grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ProfileAvatar profile={profile} className="size-9" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-20 w-52 rounded-xl border bg-popover p-1 shadow-lg"
        >
          {items.map(({ to, label, icon: Icon }) => (
            <DropdownMenu.Item key={to} asChild>
              <Link
                to={to}
                className="flex min-h-12 items-center gap-3 rounded-lg px-3 outline-none data-highlighted:bg-secondary"
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
