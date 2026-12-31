import { PageHeader } from '@/components/page-header'
import { SignOutButton } from '@/components/sign-out-button'
import type { Access } from '@/lib/access'

/** Instead of every page, for people who are locked or not in a household. */
export function NoAccess({ status }: { status: Access['status'] }) {
  return (
    <>
      <PageHeader title={status === 'locked' ? 'Zugang gesperrt' : 'Noch kein Haushalt'} />
      <p className="mb-6 text-muted-foreground">
        {status === 'locked'
          ? 'Dein Konto oder dein Haushalt ist gesperrt. Bitte melde dich bei einem Admin.'
          : 'Dein Konto gehört noch zu keinem Haushalt. Bitte melde dich bei einem Admin.'}
      </p>
      <SignOutButton />
    </>
  )
}
