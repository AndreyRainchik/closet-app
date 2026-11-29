import type { ReactNode } from 'react'

export function Page({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <div className="mt-4">{children}</div>
    </section>
  )
}
