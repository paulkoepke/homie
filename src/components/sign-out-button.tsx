import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { turnOffPush } from '@/lib/push'
import { supabase } from '@/lib/supabase'

async function signOut() {
  // Also without a connection, a device that is signed out gets no reminders.
  await turnOffPush().catch(() => {})
  // Only this device, the default would sign out all of them.
  await supabase.auth.signOut({ scope: 'local' })
}

export function SignOutButton() {
  return (
    <Button variant="outline" className="h-11 w-full text-base" onClick={signOut}>
      <LogOut aria-hidden />
      Abmelden
    </Button>
  )
}
