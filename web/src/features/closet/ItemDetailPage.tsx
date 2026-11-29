import { useParams } from 'react-router'
import { useGoBack } from '../../components/useGoBack'
import { ItemImage } from '../../components/ItemImage'
import { Page } from '../../components/Page'
import { Button, Chip, Empty, ErrorText } from '../../components/ui'
import { useItemImages } from '../../lib/photos'
import { label } from '../../lib/vocab'
import { useDeleteItem, useItem, useUpdateItem, useWearStats } from './api'
import { ItemForm } from './ItemForm'
import { formFromItem, formToRow, ITEM_STATUSES } from './itemSchema'

export function ItemDetailPage() {
  const { id } = useParams()
  const { data: item, isPending } = useItem(id)
  if (isPending) return null
  if (!item) return <Page title="Item" back={{ fallback: '/closet' }}><Empty>Item not found.</Empty></Page>
  return <ItemDetail key={item.id} item={item} />
}

function ItemDetail({ item }: { item: NonNullable<ReturnType<typeof useItem>['data']> }) {
  const goBack = useGoBack('/closet')
  const images = useItemImages([item], 'full')
  const update = useUpdateItem()
  const remove = useDeleteItem()
  const stats = useWearStats(item.id)

  const onDelete = () => {
    if (!window.confirm('Delete this item and its photos? To keep its history, set it to Retired instead.')) return
    remove.mutate(item, { onSuccess: goBack })
  }

  return (
    <Page title={item.name ?? item.subcategory ?? 'Item'} back={{ fallback: '/closet' }}>
      <ItemImage src={images[item.id]} alt={item.name ?? 'Item'} className="h-72" />
      <p className="mt-3 text-sm text-stone-600">
        {stats.data
          ? stats.data.count === 0
            ? 'Not worn yet'
            : `Worn ${stats.data.count} ${stats.data.count === 1 ? 'time' : 'times'} · last ${stats.data.lastWorn}`
          : ' '}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {ITEM_STATUSES.map((s) => (
          <Chip key={s} selected={item.status === s} onClick={() => update.mutate({ id: item.id, patch: { status: s } })}>
            {label(s)}
          </Chip>
        ))}
      </div>

      <div className="mt-6">
        <ItemForm
          // Remount when status changes via the chips so the form shows it.
          key={item.status}
          initial={formFromItem(item)}
          submitLabel={update.isSuccess && !update.isPending ? 'Saved ✓' : 'Save changes'}
          busy={update.isPending}
          onSubmit={(values) => update.mutate({ id: item.id, patch: formToRow(values) })}
        />
      </div>
      <ErrorText error={update.error ?? remove.error} />

      <Button variant="danger" className="mt-8 w-full" disabled={remove.isPending} onClick={onDelete}>
        Delete item
      </Button>
    </Page>
  )
}
