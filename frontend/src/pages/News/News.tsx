import React, { useEffect, useState } from 'react'
import { ExternalLink, TrendingUp } from 'lucide-react'
import { api } from '../../services/api'

interface NewsItem { _id: string; link: string; title: string; summary: string; source: string; isRelease: boolean; publishedAt: string }
interface Trend { name: string; count: number }

const TABS = [
  { key: '', label: 'All' },
  { key: 'devops', label: 'DevOps' },
  { key: 'cloud', label: 'Cloud' },
  { key: 'tools', label: 'Tools' },
  { key: 'releases', label: 'New releases' },
]

const News: React.FC = () => {
  const [tab, setTab] = useState('')
  const [items, setItems] = useState<NewsItem[] | null>(null)
  const [trends, setTrends] = useState<Trend[]>([])
  const [weekTotal, setWeekTotal] = useState(0)
  const [error, setError] = useState(false)

  useEffect(() => {
    let current = true
    setItems(null)
    setError(false)
    const query = tab === 'releases' ? '?releases=true' : tab ? `?topic=${tab}` : ''
    api.get(`/news${query}`)
      .then((r) => { if (current) { setItems(r.data.data); setTrends(r.data.trends); setWeekTotal(r.data.weekTotal) } })
      .catch(() => { if (current) { setError(true); setItems([]) } })
    return () => { current = false }
  }, [tab])

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl font-bold">DevOps News</h1>
      <p className="text-slate-600 dark:text-gray-400">The latest from DevOps, cloud and tool makers. Updated through the day.</p>

      {trends.length > 0 && (
        <section className="card p-5 mt-6">
          <h2 className="flex items-center gap-2 font-semibold"><TrendingUp className="w-5 h-5" /> Most talked about this week</h2>
          <p className="text-xs text-slate-500 dark:text-gray-400">Counted from {weekTotal} headlines.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {trends.map((t) => <li key={t.name} className="px-3 py-1 rounded-full text-sm bg-cyan-500/10">{t.name} · {t.count}</li>)}
          </ul>
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} aria-pressed={tab === t.key}
            className={tab === t.key ? 'btn-primary' : 'btn-secondary'}>{t.label}</button>
        ))}
      </div>

      {items === null ? <p className="mt-8">Loading news…</p>
        : error ? <p className="mt-8">Could not load the news. Try again shortly.</p>
        : items.length === 0 ? <p className="mt-8">No news yet. It appears a minute after the server starts.</p>
        : (
          <ul className="mt-6 space-y-3">
            {items.map((n) => (
              <li key={n._id} className="card p-4">
                <p className="text-xs text-slate-500 dark:text-gray-400">{n.source} · {new Date(n.publishedAt).toLocaleDateString()}{n.isRelease ? ' · Release' : ''}</p>
                <a href={n.link} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-start gap-2 font-semibold hover:underline">
                  {n.title} <ExternalLink className="w-4 h-4 mt-1 shrink-0" />
                </a>
                <p className="mt-1 text-sm text-slate-600 dark:text-gray-400">{n.summary}</p>
              </li>
            ))}
          </ul>
        )}
    </div>
  )
}

export default News
