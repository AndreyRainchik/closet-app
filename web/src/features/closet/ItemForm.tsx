import { useState, type FormEvent } from 'react'
import { Button, Chip, Field, inputClass, ScaleInput, Swatch } from '../../components/ui'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  COLOR_HEX,
  COLORS,
  FORMALITY_SCALE,
  label,
  PATTERNS,
  SEASONS,
  WARMTH_SCALE,
} from '../../lib/vocab'
import { ITEM_STATUSES, type ItemFormInput, type ItemFormOutput, ItemFormSchema } from './itemSchema'

type Props = {
  initial: ItemFormInput
  submitLabel: string
  onSubmit: (values: ItemFormOutput) => Promise<unknown> | void
  busy?: boolean
  /** Extra buttons rendered next to submit (e.g. Discard). */
  actions?: React.ReactNode
}

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
}

export function ItemForm({ initial, submitLabel, onSubmit, busy, actions }: Props) {
  const [v, setV] = useState<ItemFormInput>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showMore, setShowMore] = useState(Boolean(initial.size || initial.price || initial.purchase_date || initial.source_url))
  const set = <K extends keyof ItemFormInput>(key: K, value: ItemFormInput[K]) => setV((prev) => ({ ...prev, [key]: value }))

  function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = ItemFormSchema.safeParse(v)
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] ??= issue.message
      setErrors(errs)
      return
    }
    setErrors({})
    void onSubmit(parsed.data)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Field label="Name">
        <input className={inputClass} value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="Navy merino crewneck" />
      </Field>

      <Field label="Category" error={errors.category}>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c} selected={v.category === c} onClick={() => set('category', c)}>
              {CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Type">
        <input className={inputClass} value={v.subcategory} onChange={(e) => set('subcategory', e.target.value)} placeholder="crewneck sweater" />
      </Field>

      <Field label="Colors" error={errors.colors} hint="Most prominent first">
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c) => (
            <Chip key={c} selected={v.colors.includes(c)} onClick={() => set('colors', toggle(v.colors, c))}>
              <Swatch color={COLOR_HEX[c]} />
              {label(c)}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Warmth" error={errors.warmth}>
        <ScaleInput value={v.warmth} onChange={(n) => set('warmth', n)} labels={WARMTH_SCALE} />
      </Field>

      <Field label="Formality" error={errors.formality}>
        <ScaleInput value={v.formality} onChange={(n) => set('formality', n)} labels={FORMALITY_SCALE} />
      </Field>

      <Field label="Seasons">
        <div className="flex flex-wrap gap-2">
          {SEASONS.map((s) => (
            <Chip key={s} selected={v.seasons.includes(s)} onClick={() => set('seasons', toggle(v.seasons, s))}>
              {label(s)}
            </Chip>
          ))}
        </div>
      </Field>

      <label className="flex items-center gap-3">
        <input type="checkbox" className="h-5 w-5" checked={v.waterproof} onChange={(e) => set('waterproof', e.target.checked)} />
        <span className="text-sm font-medium text-stone-700">Waterproof (rain-ready)</span>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Pattern">
          <select className={inputClass} value={v.pattern ?? ''} onChange={(e) => set('pattern', (e.target.value || null) as ItemFormInput['pattern'])}>
            <option value="">—</option>
            {PATTERNS.map((p) => (
              <option key={p} value={p}>
                {label(p)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Material">
          <input className={inputClass} value={v.material} onChange={(e) => set('material', e.target.value)} placeholder="wool" />
        </Field>
        <Field label="Brand">
          <input className={inputClass} value={v.brand} onChange={(e) => set('brand', e.target.value)} />
        </Field>
        <Field label="Status">
          <select className={inputClass} value={v.status} onChange={(e) => set('status', e.target.value as ItemFormInput['status'])}>
            {ITEM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {showMore ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Size">
            <input className={inputClass} value={v.size} onChange={(e) => set('size', e.target.value)} />
          </Field>
          <Field label="Price" error={errors.price}>
            <input className={inputClass} inputMode="decimal" value={v.price} onChange={(e) => set('price', e.target.value)} />
          </Field>
          <Field label="Purchased">
            <input type="date" className={inputClass} value={v.purchase_date} onChange={(e) => set('purchase_date', e.target.value)} />
          </Field>
          <Field label="Product link">
            <input type="url" className={inputClass} value={v.source_url} onChange={(e) => set('source_url', e.target.value)} />
          </Field>
        </div>
      ) : (
        <button type="button" className="self-start text-sm text-stone-600 underline" onClick={() => setShowMore(true)}>
          Size, price, purchase date…
        </button>
      )}

      <div className="flex gap-3">
        <Button type="submit" disabled={busy} className="flex-1">
          {busy ? 'Saving…' : submitLabel}
        </Button>
        {actions}
      </div>
    </form>
  )
}
