import { Page } from '../../../components/Page'
import { Button, ButtonLink, Empty, ErrorText } from '../../../components/ui'
import { ItemImage } from '../../../components/ItemImage'
import { useSignedUrls } from '../../../lib/photos'
import { type Draft, isStuck, useDiscardDraft, useDrafts, useRetryTagging, useSaveDraft } from '../api'
import { ItemForm } from '../ItemForm'
import { formFromDraft, formToRow } from '../itemSchema'

export function ReviewPage() {
  const drafts = useDrafts()
  const list = drafts.data ?? []
  const cutouts = useSignedUrls('cutouts', list.map((d) => d.cutout_path))
  const originals = useSignedUrls('originals', list.map((d) => d.photo_path))
  const ready = list.filter((d) => d.status === 'ready')
  const waiting = list.filter((d) => d.status !== 'ready')

  return (
    <Page title="Review">
      {drafts.isPending ? null : list.length === 0 ? (
        <Empty>
          Nothing to review. <ButtonLink to="/closet/add" variant="ghost">Add items</ButtonLink>
        </Empty>
      ) : (
        <div className="flex flex-col gap-6">
          {waiting.length > 0 && (
            <ul className="flex flex-col gap-2">
              {waiting.map((d) => (
                <WaitingRow key={d.id} draft={d} src={cutouts[d.cutout_path ?? ''] ?? originals[d.photo_path]} />
              ))}
            </ul>
          )}
          {ready.map((d) => (
            <ReviewCard
              key={d.id}
              draft={d}
              src={cutouts[d.cutout_path ?? ''] ?? originals[d.photo_path]}
              original={originals[d.photo_path]}
            />
          ))}
        </div>
      )}
    </Page>
  )
}

function WaitingRow({ draft, src }: { draft: Draft; src: string | undefined }) {
  const retry = useRetryTagging()
  const discard = useDiscardDraft()
  const failed = draft.status === 'error' || isStuck(draft)
  return (
    <li className="flex items-center gap-3 rounded-xl bg-white p-2 shadow-sm">
      <ItemImage src={src} alt="" className="h-14 w-14 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${failed ? 'text-red-700' : ''}`}>{failed ? 'Tagging failed' : 'Tagging…'}</p>
        {draft.error && <p className="truncate text-xs text-stone-500">{draft.error}</p>}
      </div>
      {failed && (
        <div className="flex gap-1">
          <Button variant="secondary" className="px-3 py-1.5 text-sm" disabled={retry.isPending} onClick={() => retry.mutate(draft.id)}>
            Retry
          </Button>
          <Button variant="ghost" className="px-2 py-1.5 text-sm" disabled={discard.isPending} onClick={() => discard.mutate(draft)}>
            Discard
          </Button>
        </div>
      )}
    </li>
  )
}

function ReviewCard({ draft, src, original }: { draft: Draft; src: string | undefined; original: string | undefined }) {
  const save = useSaveDraft()
  const discard = useDiscardDraft()
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="mb-4 flex gap-3">
        <ItemImage src={src} alt="Item" className="h-40 flex-1" />
        {draft.cutout_path && original && <ItemImage src={original} alt="Original photo" className="h-40 w-28" />}
      </div>
      {draft.source_url && (
        <a href={draft.source_url} target="_blank" rel="noreferrer" className="mb-3 block truncate text-sm text-stone-500 underline">
          From {new URL(draft.source_url).hostname.replace(/^www\./, '')}
        </a>
      )}
      <ItemForm
        initial={formFromDraft(draft)}
        submitLabel="Save to closet"
        busy={save.isPending}
        onSubmit={(values) => save.mutate({ draft, row: formToRow(values) })}
        actions={
          <Button variant="secondary" disabled={discard.isPending} onClick={() => discard.mutate(draft)}>
            Discard
          </Button>
        }
      />
      <div className="mt-2">
        <ErrorText error={save.error ?? discard.error} />
      </div>
    </article>
  )
}
