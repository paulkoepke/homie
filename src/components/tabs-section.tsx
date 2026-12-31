import { Pin, PinOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { ErrorText } from '@/components/error-text'
import { homeItem, type NavItem, tabItems } from '@/components/nav-items'
import { SortableList } from '@/components/sortable-list'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { CONNECTION_ERROR } from '@/lib/messages'
import { useChangeTabSettings, useTabSettings } from '@/lib/tab-settings'
import { groupTabs, QUICK_PLACES, type TabSettings } from '@/lib/tabs'
import { cn } from '@/lib/utils'

/** Sorts and hides the tabs of the signed-in user, and chooses those with quick access. */
export function TabsSection() {
  const settings = useTabSettings()
  const change = useChangeTabSettings()
  const { hidden } = settings
  const { quick, others } = groupTabs(tabItems, settings)
  const quickIds = quick.map(({ id }) => id)
  const isFull = quick.length >= QUICK_PLACES

  // Always stores the quick access, because without it, it would follow from the order.
  const save = (changes: Partial<TabSettings>) =>
    change.mutate({ ...settings, quick: quickIds, ...changes })

  const withoutHidden = (id: string) => hidden.filter((other) => other !== id)

  return (
    <section>
      <h2 className="mb-1 text-sm font-bold text-primary">Tabs</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Der Schnellzugriff ist immer in der Navigation, alles andere findest du unter „Mehr“. Gilt
        nur für dich, auf all deinen Geräten.
      </p>
      {change.isError && <ErrorText>{CONNECTION_ERROR}</ErrorText>}

      <h3 className="mb-2 text-sm font-semibold">
        Schnellzugriff ({quick.length} von {QUICK_PLACES})
      </h3>
      <div className="mb-2 flex min-h-12 items-center rounded-xl border bg-card px-4">
        <TabName item={homeItem} />
        <span className="text-sm text-muted-foreground">Immer dabei</span>
      </div>
      <SortableList
        items={quick.map((item) => ({
          id: item.id,
          name: item.label,
          content: (
            <>
              <TabName item={item} />
              <PinButton
                label={`${item.label} aus dem Schnellzugriff nehmen`}
                onClick={() => save({ quick: quickIds.filter((id) => id !== item.id) })}
              >
                <PinOff aria-hidden className="size-5" />
              </PinButton>
            </>
          ),
        }))}
        onReorder={(ids) => save({ quick: ids })}
      />

      <h3 className="mt-5 mb-1 text-sm font-semibold">Unter „Mehr“</h3>
      <p className="mb-2 text-sm text-muted-foreground">
        {isFull
          ? 'Der Schnellzugriff ist voll. Nimm oben zuerst einen Tab heraus, um einen anderen anzuheften.'
          : 'Mit der Pinnadel kommt ein Tab in den Schnellzugriff.'}
      </p>
      <SortableList
        items={others.map((item) => {
          const { id, label } = item
          const visible = !hidden.includes(id)
          return {
            id,
            name: label,
            content: (
              <>
                <TabName item={item} muted={!visible} />
                <PinButton
                  label={`${label} in den Schnellzugriff`}
                  disabled={isFull}
                  onClick={() => save({ quick: [...quickIds, id], hidden: withoutHidden(id) })}
                >
                  <Pin aria-hidden className="size-5" />
                </PinButton>
                <Switch
                  aria-label={`${label} anzeigen`}
                  checked={visible}
                  onCheckedChange={(checked) =>
                    save({ hidden: checked ? withoutHidden(id) : [...hidden, id] })
                  }
                  className="mx-2"
                />
              </>
            ),
          }
        })}
        onReorder={(ids) => save({ order: [...quickIds, ...ids] })}
      />
    </section>
  )
}

function TabName({ item, muted }: { item: NavItem; muted?: boolean }) {
  return (
    <span className={cn('flex flex-1 items-center gap-3', muted && 'text-muted-foreground')}>
      <item.icon aria-hidden className="size-5" />
      {item.label}
    </span>
  )
}

interface PinButtonProps {
  label: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}

function PinButton({ label, ...props }: PinButtonProps) {
  return (
    <Button
      variant="ghost"
      aria-label={label}
      title={label}
      className="size-11 text-muted-foreground"
      {...props}
    />
  )
}
