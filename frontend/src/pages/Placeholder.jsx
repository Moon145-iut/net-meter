import { Construction } from 'lucide-react'

export default function Placeholder({ title }) {
  return (
    <div className="rounded-xl border border-slate-200
                    bg-white p-12 text-center shadow-sm">

      <div className="mx-auto flex h-16 w-16
                      items-center justify-center
                      rounded-xl bg-slate-100">

        <Construction
          size={30}
          className="text-slate-500"
        />

      </div>

      <h1 className="mt-6 text-2xl font-bold">
        {title}
      </h1>

      <p className="mt-3 text-slate-500">
        This module is under development.
      </p>

    </div>
  )
}