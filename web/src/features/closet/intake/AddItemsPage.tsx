import { useRef } from 'react'
import { Link } from 'react-router'
import { Page } from '../../../components/Page'
import { Button } from '../../../components/ui'
import { useSession } from '../../auth/auth-context'
import { useDrafts } from '../api'
import { addFiles, clearFinished, type Job, type JobStatus, useIntakeJobs } from './queue'

const STATUS_TEXT: Record<JobStatus, string> = {
  queued: 'Waiting',
  preparing: 'Preparing',
  'removing-bg': 'Removing background',
  uploading: 'Uploading',
  tagging: 'Tagging',
  done: 'Ready to review',
  error: 'Failed',
}

export function AddItemsPage() {
  const session = useSession()
  const jobs = useIntakeJobs()
  const drafts = useDrafts()
  const cameraRef = useRef<HTMLInputElement>(null)
  const libraryRef = useRef<HTMLInputElement>(null)

  const onFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) addFiles(e.target.files, session.user.id)
    e.target.value = ''
  }
  const toReview = drafts.data?.length ?? 0
  const finished = jobs.some((j) => j.status === 'done' || j.status === 'error')

  return (
    <Page title="Add items">
      <p className="text-sm text-stone-600">
        Lay each item flat or hang it against a plain background. One item per photo. You can keep adding while earlier
        photos process.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button onClick={() => cameraRef.current?.click()}>Take photo</Button>
        <Button variant="secondary" onClick={() => libraryRef.current?.click()}>
          Choose photos
        </Button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onFiles} />
      <input ref={libraryRef} type="file" accept="image/*" multiple hidden onChange={onFiles} />

      {toReview > 0 && (
        <Link to="/closet/review" className="mt-4 flex items-center justify-between rounded-xl bg-amber-50 px-4 py-3 text-amber-900">
          <span>{toReview} to review</span>
          <span aria-hidden>→</span>
        </Link>
      )}

      {jobs.length > 0 && (
        <ul className="mt-6 flex flex-col gap-2">
          {jobs.map((j) => (
            <JobRow key={j.id} job={j} />
          ))}
        </ul>
      )}
      {finished && (
        <button type="button" className="mt-3 text-sm text-stone-500 underline" onClick={clearFinished}>
          Clear finished
        </button>
      )}
      <p className="mt-6 text-xs text-stone-500">
        The first photo downloads the background-removal model (about 40 MB) once. Keep the app open until uploads
        finish; tagging carries on even if you close it.
      </p>
    </Page>
  )
}

function JobRow({ job }: { job: Job }) {
  const active = job.status !== 'done' && job.status !== 'error'
  return (
    <li className="flex items-center gap-3 rounded-xl bg-white p-2 shadow-sm">
      <img src={job.previewUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${job.status === 'error' ? 'text-red-700' : ''}`}>{STATUS_TEXT[job.status]}</p>
        <p className="truncate text-xs text-stone-500">{job.error ?? job.detail ?? job.name}</p>
      </div>
      {active && <span className="h-4 w-4 animate-spin rounded-full border-2 border-stone-300 border-t-stone-900" />}
    </li>
  )
}
