import { useQuery } from '@tanstack/react-query'
import { Lock, Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Navigate } from 'react-router'
import { HouseholdDialog, NewUserDialog, UserDialog } from '@/components/admin-dialogs'
import { FactSection } from '@/components/fact-section'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useOnline } from '@/hooks/use-online'
import { accessQuery } from '@/lib/access'
import { adminQuery, lastSeenText, userName } from '@/lib/admin'

type OpenDialog = { type: 'user' | 'household'; id?: string }

/** Accounts and households. Only for admins, which the database checks. */
export function AdminPage() {
  const access = useQuery(accessQuery)
  const admin = useQuery({ ...adminQuery, enabled: access.data?.is_admin === true })
  // Without a connection, nobody knows who is online.
  const connected = useOnline()
  const [dialog, setDialog] = useState<OpenDialog>()
  const onClose = () => setDialog(undefined)

  if (access.data && !access.data.is_admin) return <Navigate to="/home" replace />
  if (!admin.data) {
    return (
      <>
        <PageHeader title="Admin" />
        <QueryStatus queries={[access, admin]} />
      </>
    )
  }

  const { users, households } = admin.data
  const membersOf = (id?: string) => users.filter((user) => id && user.household_id === id)
  const openUser = dialog?.type === 'user' ? users.find(({ id }) => id === dialog.id) : undefined
  const openHousehold =
    dialog?.type === 'household' ? households.find(({ id }) => id === dialog.id) : undefined

  return (
    <>
      <PageHeader title="Admin" />
      <div className="grid gap-6">
        <FactSection
          title={`Nutzer (${users.length})`}
          action={<AddButton onClick={() => setDialog({ type: 'user' })} />}
        >
          <ul className="divide-y">
            {users.map((user) => (
              <li key={user.id}>
                <Row locked={user.locked} onClick={() => setDialog({ type: 'user', id: user.id })}>
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="min-w-0 break-words">
                      {userName(user)}
                      {user.is_admin && <span className="text-sm text-primary"> Admin</span>}
                    </span>
                    {connected && user.online ? (
                      <span className="flex items-center gap-1.5 text-sm text-primary">
                        <span aria-hidden className="size-2 rounded-full bg-primary" />
                        Online
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        {lastSeenText(user.last_seen_at)}
                      </span>
                    )}
                  </span>
                  <span className="block text-sm break-words text-muted-foreground">
                    {userName(user) !== user.email && `${user.email}, `}
                    {households.find(({ id }) => id === user.household_id)?.name ?? 'kein Haushalt'}
                  </span>
                </Row>
              </li>
            ))}
          </ul>
        </FactSection>
        <FactSection
          title={`Haushalte (${households.length})`}
          action={<AddButton onClick={() => setDialog({ type: 'household' })} />}
        >
          <ul className="divide-y">
            {households.map(({ id, name, locked }) => (
              <li key={id}>
                <Row locked={locked} onClick={() => setDialog({ type: 'household', id })}>
                  <span className="block break-words">{name}</span>
                  <span className="block text-sm break-words text-muted-foreground">
                    {membersOf(id)
                      .map(userName)
                      .join(', ') || 'Noch keine Nutzer'}
                  </span>
                </Row>
              </li>
            ))}
          </ul>
        </FactSection>
      </div>
      {dialog?.type === 'user' && !dialog.id && (
        <NewUserDialog households={households} onClose={onClose} />
      )}
      {openUser && <UserDialog user={openUser} households={households} onClose={onClose} />}
      {dialog?.type === 'household' && (!dialog.id || openHousehold) && (
        <HouseholdDialog
          household={openHousehold}
          members={membersOf(openHousehold?.id)}
          onClose={onClose}
        />
      )}
    </>
  )
}

function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" className="h-10" onClick={onClick}>
      <Plus aria-hidden />
      Anlegen
    </Button>
  )
}

interface RowProps {
  locked: boolean
  onClick: () => void
  children: ReactNode
}

function Row({ locked, onClick, children }: RowProps) {
  return (
    <button
      type="button"
      className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left"
      onClick={onClick}
    >
      <span className="min-w-0 flex-1">{children}</span>
      {locked && (
        <span className="flex shrink-0 items-center gap-1 text-sm text-destructive">
          <Lock aria-hidden className="size-4" />
          Gesperrt
        </span>
      )}
    </button>
  )
}
