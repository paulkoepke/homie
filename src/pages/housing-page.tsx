import { useQuery } from '@tanstack/react-query'
import { ChartLine, Pencil } from 'lucide-react'
import { useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import {
  AddressDialog,
  CostDialog,
  CostHistoryDialog,
  EditCostTypeDialog,
  NewCostTypeDialog,
  ResidentsDialog,
} from '@/components/home-dialogs'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { formatAddress } from '@/lib/address'
import { formatLongDate } from '@/lib/dates'
import { formatEuros } from '@/lib/euros'
import { stateLabels } from '@/lib/holidays'
import { type CostType, costHistory, monthlyCosts } from '@/lib/home'
import { homeQuery, useChangeHome } from '@/lib/homes'
import { CHANGE_ERROR } from '@/lib/messages'

type OpenDialog =
  | { type: 'address' | 'residents' | 'new-type' }
  | { type: 'cost' | 'history' | 'edit-type'; typeId: string }

export function HousingPage() {
  const home = useQuery(homeQuery)
  const changeHome = useChangeHome()
  const today = useToday()
  const [dialog, setDialog] = useState<OpenDialog>()

  if (!home.data) {
    return (
      <>
        <PageHeader title="Wohnen" />
        <QueryStatus queries={[home]} />
      </>
    )
  }

  const address = formatAddress(home.data)
  const { state } = home.data
  const { residents, home_cost_types: costTypes } = home.data
  const { total, perHead } = monthlyCosts(home.data)
  // Looked up again on every render, so that an open dialog shows changes.
  const openType =
    dialog && 'typeId' in dialog ? costTypes.find(({ id }) => id === dialog.typeId) : undefined
  const dialogProps = {
    home: home.data,
    today,
    onChange: changeHome.mutate,
    onClose: () => setDialog(undefined),
  }

  return (
    <>
      <PageHeader title="Wohnen" />
      {changeHome.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <div className="grid gap-6">
        <FactSection
          title="Adresse"
          action={
            <Button variant="ghost" className="h-10" onClick={() => setDialog({ type: 'address' })}>
              {address || state ? 'Ändern' : 'Eintragen'}
            </Button>
          }
        >
          {address ? (
            // One tap selects all of it, for copying.
            <p className="px-4 py-3 break-words whitespace-pre-line select-all">{address}</p>
          ) : (
            <p className="px-4 py-3 text-muted-foreground">Noch nicht eingetragen.</p>
          )}
          {state && (
            <p className="border-t px-4 py-3 text-sm text-muted-foreground">
              Bundesland: {stateLabels[state]}
            </p>
          )}
        </FactSection>
        <FactSection
          title="Kosten pro Monat"
          action={
            <Button variant="ghost" className="h-10" onClick={() => setDialog({ type: 'new-type' })}>
              Hinzufügen
            </Button>
          }
        >
          {costTypes.length === 0 ? (
            <p className="px-4 py-3 text-muted-foreground">Noch keine Kosten angelegt.</p>
          ) : (
            <ul className="divide-y">
              {costTypes.map((costType) => (
                <CostRow
                  key={costType.id}
                  costType={costType}
                  onUpdate={() => setDialog({ type: 'cost', typeId: costType.id })}
                  onShowHistory={() => setDialog({ type: 'history', typeId: costType.id })}
                />
              ))}
            </ul>
          )}
        </FactSection>
        {costTypes.length > 0 && (
          <FactSection
            title="Zusammen"
            action={
              <Button
                variant="ghost"
                className="h-10"
                onClick={() => setDialog({ type: 'residents' })}
              >
                Personen ändern
              </Button>
            }
          >
            <dl className="grid grid-cols-2 gap-3 px-4 py-3">
              <div>
                <dt className="text-sm text-muted-foreground">Gesamt</dt>
                <dd className="font-heading text-xl font-medium">{formatEuros(total)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">
                  Pro Kopf ({residents} {residents === 1 ? 'Person' : 'Personen'})
                </dt>
                <dd className="font-heading text-xl font-medium">{formatEuros(perHead)}</dd>
              </div>
            </dl>
          </FactSection>
        )}
      </div>
      {dialog?.type === 'address' && <AddressDialog {...dialogProps} />}
      {dialog?.type === 'residents' && <ResidentsDialog {...dialogProps} />}
      {dialog?.type === 'new-type' && <NewCostTypeDialog {...dialogProps} />}
      {dialog?.type === 'cost' && openType && (
        <CostDialog
          {...dialogProps}
          costType={openType}
          onEditType={() => setDialog({ type: 'edit-type', typeId: openType.id })}
        />
      )}
      {dialog?.type === 'edit-type' && openType && (
        <EditCostTypeDialog {...dialogProps} costType={openType} />
      )}
      {dialog?.type === 'history' && openType && (
        <CostHistoryDialog {...dialogProps} costType={openType} />
      )}
    </>
  )
}

interface CostRowProps {
  costType: CostType
  onUpdate: () => void
  onShowHistory: () => void
}

function CostRow({ costType, onUpdate, onShowHistory }: CostRowProps) {
  const label = costType.name
  const current = costHistory(costType).at(0)
  return (
    <li className="flex items-center py-2 pr-1 pl-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm break-words text-muted-foreground">
          {label}
          {!costType.in_total && ' (nicht im Gesamtbetrag)'}
        </p>
        {current ? (
          <p>
            <span className="font-heading text-xl font-medium">{formatEuros(current.amount)}</span>{' '}
            <span className="text-sm whitespace-nowrap text-muted-foreground">
              ab {formatLongDate(current.date)}
            </span>
          </p>
        ) : (
          <p className="text-muted-foreground">Noch nicht eingetragen.</p>
        )}
      </div>
      <Button
        variant="ghost"
        aria-label={`Verlauf ${label}`}
        className="size-11 text-muted-foreground"
        disabled={!current}
        onClick={onShowHistory}
      >
        <ChartLine aria-hidden />
      </Button>
      <Button
        variant="ghost"
        aria-label={`${label} aktualisieren`}
        className="size-11 text-muted-foreground"
        onClick={onUpdate}
      >
        <Pencil aria-hidden />
      </Button>
    </li>
  )
}
