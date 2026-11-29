import type { ReactNode } from 'react'
import { BackButton } from './BackButton'

type Props = {
  title: string
  children?: ReactNode
  /** Show a Back button; goes to `fallback` when there's no previous view. */
  back?: { fallback: string }
}

export function Page({ title, children, back }: Props) {
  return (
    <section className="mx-auto max-w-2xl px-4 py-6">
      {back && <BackButton fallback={back.fallback} />}
      <h1 className="text-2xl font-semibold">{title}</h1>
      <div className="mt-4">{children}</div>
    </section>
  )
}
