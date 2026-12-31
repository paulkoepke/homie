import { useQuery } from '@tanstack/react-query'
import { Navigate, useLocation, useParams } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { SortableList } from '@/components/sortable-list'
import { categoriesQuery, isListKind, kindLabels, useReorderCategories } from '@/lib/catalog'
import { CONNECTION_ERROR } from '@/lib/messages'

/** Puts the sections in the order of the store. */
export function CategoriesPage() {
  const { kind } = useParams()
  const { state } = useLocation() as { state: { backTo?: string } | null }
  const categories = useQuery(categoriesQuery)
  const reorder = useReorderCategories()
  if (!isListKind(kind)) return <Navigate to="/lists" replace />

  return (
    <>
      <PageHeader title="Abteilungen" backTo={state?.backTo ?? '/lists'} />
      <p className="mb-3 text-muted-foreground">
        Zieh die Abteilungen in die Reihenfolge, in der ihr durch den Laden geht. Sie gilt für alle
        Listen mit den Abteilungen „{kindLabels[kind]}“.
      </p>
      {reorder.isError && <ErrorText>{CONNECTION_ERROR}</ErrorText>}
      {!categories.data ? (
        <QueryStatus queries={[categories]} />
      ) : (
        <SortableList
          items={categories.data
            .filter((category) => category.list === kind)
            .map(({ id, name }) => ({ id, name, content: name }))}
          onReorder={reorder.mutate}
        />
      )}
    </>
  )
}
