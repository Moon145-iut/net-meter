export default function ServiceCard({
  name,
  status,
  description,
  icon: Icon,
}) {
  const healthy = [
    'healthy',
    'connected',
    'running',
  ].includes(status)

  const pending = [
    'checking',
    'pending',
    'unknown',
  ].includes(status)

  const statusColor = healthy
    ? 'bg-green-100 text-green-700'
    : pending
      ? 'bg-amber-100 text-amber-700'
      : 'bg-red-100 text-red-700'

  return (
    <article className="rounded-xl border border-slate-200
                        bg-white p-6 shadow-sm">

      <div className="flex items-center justify-between">

        <div className="rounded-lg bg-slate-100
                        p-3 text-slate-600">
          <Icon size={24} />
        </div>

        <span className={`rounded-full px-3 py-1
                         text-xs font-medium capitalize
                         ${statusColor}`}>
          {status}
        </span>

      </div>

      <h2 className="mt-5 font-semibold text-slate-900">
        {name}
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        {description}
      </p>

    </article>
  )
}