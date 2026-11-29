import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ItemImage } from '../../components/ItemImage'
import { Page } from '../../components/Page'
import { Button, ButtonLink, Empty, ErrorText, inputClass } from '../../components/ui'
import { useItemImages } from '../../lib/photos'
import { CATEGORY_LABELS, label } from '../../lib/vocab'
import { useItems } from '../closet/api'
import { outfitItemIds, useDeleteOutfit, useLogWear, useOutfit } from './api'
import { today } from './calendar'

export function OutfitDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const outfit = useOutfit(id)
  const items = useItems()
  const images = useItemImages(items.data ?? [])
  const remove = useDeleteOutfit()
  const logWear = useLogWear()
  const [date, setDate] = useState(today)

  if (outfit.isPending) return null
  const o = outfit.data
  if (!o) return <Page title="Outfit"><Empty>Outfit not found.</Empty></Page>
  const byId = new Map((items.data ?? []).map((i) => [i.id, i]))

  const onDelete = () => {
    if (!window.confirm('Delete this outfit? Wear-log entries keep their items.')) return
    remove.mutate(o.id, { onSuccess: () => navigate('/outfits', { replace: true }) })
  }

  return (
    <Page title={o.name ?? 'Untitled outfit'}>
      {o.occasion && <p className="-mt-2 mb-4 text-stone-600">{o.occasion}</p>}
      <ul className="grid grid-cols-2 gap-3">
        {o.outfit_items.map((r) => {
          const item = byId.get(r.item_id)
          return (
            <li key={r.item_id}>
              <Link to={`/closet/${r.item_id}`}>
                <ItemImage src={images[r.item_id]} alt={item?.name ?? ''} className="aspect-square" />
                <p className="mt-1 truncate text-sm">{item?.name ?? item?.subcategory ?? 'Deleted item'}</p>
                <p className="text-xs text-stone-500">
                  {CATEGORY_LABELS[r.slot]}
                  {item && item.status !== 'available' ? ` · ${label(item.status)}` : ''}
                </p>
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
        <p className="mb-2 font-medium">Log as worn</p>
        <div className="flex gap-2">
          <input type="date" className={inputClass} value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          <Button
            disabled={logWear.isPending}
            onClick={() => logWear.mutate({ date, outfit_id: o.id, item_ids: outfitItemIds(o) })}
          >
            {logWear.isSuccess ? 'Logged ✓' : 'Wore it'}
          </Button>
        </div>
        <ErrorText error={logWear.error} />
      </div>

      <div className="mt-6 flex gap-3">
        <ButtonLink to={`/outfits/${o.id}/edit`} variant="secondary" className="flex-1">
          Edit
        </ButtonLink>
        <Button variant="danger" className="flex-1" disabled={remove.isPending} onClick={onDelete}>
          Delete
        </Button>
      </div>
      <ErrorText error={remove.error} />
    </Page>
  )
}
