import { Ellipsis, Share, SquarePlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { isInstalled, openInstallPrompt } from '@/lib/install'

const steps = [
  { icon: Ellipsis, text: 'Tippe in Safari auf „…“, falls du das Teilen-Symbol nicht siehst.' },
  { icon: Share, text: 'Tippe auf „Teilen“.' },
  { icon: SquarePlus, text: 'Wähle „Zum Home-Bildschirm“ und dann „Hinzufügen“.' },
]

/** Hidden in the installed app. Safari only allows adding it by hand. */
export function InstallHint() {
  const [open, setOpen] = useState(false)
  if (isInstalled()) return null

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full text-base"
        onClick={() => {
          if (!openInstallPrompt()) setOpen(true)
        }}
      >
        <SquarePlus aria-hidden />
        Zum Home-Bildschirm
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Als App hinzufügen</DialogTitle>
            <DialogDescription>
              So startet Homie wie eine App und zeigt Einkaufslisten, Todos und Termine auch ohne Netz.
            </DialogDescription>
          </DialogHeader>
          <ol className="grid gap-4">
            {steps.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                  <Icon aria-hidden className="size-5" />
                </span>
                {text}
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted-foreground">
            Melde dich danach in der App an. Die Anmeldung aus Safari gilt dort nicht.
          </p>
        </DialogContent>
      </Dialog>
    </>
  )
}
