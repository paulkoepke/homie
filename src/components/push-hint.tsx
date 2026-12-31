import { Link } from 'react-router'
import { usePushStatus } from '@/hooks/use-push-status'

/** Says so when this device would not show a reminder. */
export function PushHint() {
  const { status } = usePushStatus()
  if (status === undefined || status === 'on') return null
  return (
    <p className="text-sm text-muted-foreground">
      Benachrichtigungen sind auf diesem Gerät aus.{' '}
      <Link to="/settings" className="text-primary underline">
        Einstellungen
      </Link>
    </p>
  )
}
