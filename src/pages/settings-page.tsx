import { useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { InstallHint } from '@/components/install-hint'
import { PageHeader } from '@/components/page-header'
import { PeopleSection } from '@/components/people-section'
import { TabsSection } from '@/components/tabs-section'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { usePushStatus } from '@/hooks/use-push-status'
import { hasPush } from '@/lib/features'
import { turnOffPush, turnOnPush } from '@/lib/push'

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Einstellungen" />
      <div className="grid gap-6">
        <PeopleSection />
        <TabsSection />
        {hasPush && <PushSection />}
      </div>
    </>
  )
}

function PushSection() {
  const { status, refresh } = usePushStatus()
  const [isBusy, setIsBusy] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  async function handleChange(checked: boolean) {
    setIsBusy(true)
    setHasFailed(false)
    try {
      await (checked ? turnOnPush() : turnOffPush())
    } catch {
      setHasFailed(true)
    }
    await refresh()
    setIsBusy(false)
  }

  return (
    <FactSection title="Benachrichtigungen">
      <div className="grid gap-3 px-4 py-3">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <Label htmlFor="push" className="text-base">
            Push-Benachrichtigungen
          </Label>
          <Switch
            id="push"
            aria-describedby="push-hint"
            checked={status === 'on'}
            disabled={isBusy || (status !== 'on' && status !== 'off')}
            onCheckedChange={handleChange}
          />
        </div>
        <p id="push-hint" className="text-sm text-muted-foreground">
          Für Termine, Geburtstage und neue Chat-Nachrichten. Gilt nur für dieses Gerät.
        </p>
        {status === 'blocked' && (
          <ErrorText>
            Mitteilungen für Homie sind auf diesem Gerät gesperrt. Erlaube sie zuerst in den
            Einstellungen des Geräts.
          </ErrorText>
        )}
        {status === 'unsupported' && (
          <>
            <p>Auf dem iPhone geht das nur in der App auf dem Home-Bildschirm, ab iOS 16.4.</p>
            <InstallHint />
          </>
        )}
        {hasFailed && (
          <ErrorText>Das hat nicht geklappt. Prüfe die Verbindung und versuche es noch einmal.</ErrorText>
        )}
      </div>
    </FactSection>
  )
}
