import { useState, useMemo, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Search, Play, RefreshCw } from 'lucide-react'
import { DataProvenanceLabel } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import './ScientistPages.css'

export default function ExperimentsPage() {
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState('startedAt')
  const [sortDir, setSortDir] = useState('desc')
  const [runs, setRuns] = useState([])
  const [loadingRuns, setLoadingRuns] = useState(false)
  const [training, setTraining] = useState(false)
  const { addToast } = useToast()

  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

  const fetchRuns = useCallback(async () => {
    setLoadingRuns(true)
    try {
      const res = await fetch(`${apiBase}/api/model/runs`)
      if (res.ok) {
        const data = await res.json()
        if (data.runs) {
          setRuns(data.runs)
        }
      }
    } catch (err) {
      console.warn('Could not fetch runs from backend:', err)
    } finally {
      setLoadingRuns(false)
    }
  }, [apiBase])

  useEffect(() => {
    fetchRuns()
  }, [fetchRuns])

  // Poll automatically while any run is queued or running
  useEffect(() => {
    const hasActiveRun = runs.some(r => r.status === 'running' || r.status === 'queued')
    if (!hasActiveRun) return
    const timer = setInterval(fetchRuns, 3000)
    return () => clearInterval(timer)
  }, [runs, fetchRuns])

  const handleStartTraining = async () => {
    setTraining(true)
    try {
      const res = await fetch(`${apiBase}/api/model/train`, { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        addToast(`Training started: ${data.jobId?.slice(0, 8)}... (${data.status})`, { type: 'info' })
        setTimeout(fetchRuns, 1000)
      } else {
        const err = await res.json()
        addToast(err.detail || 'Training failed to initiate', { type: 'error' })
      }
    } catch {
      addToast('Backend unreachable to start training', { type: 'error' })
    } finally {
      setTraining(false)
    }
  }

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
  }

  const filtered = useMemo(() => {
    let exps = [...runs]
    if (query) {
      const q = query.toLowerCase()
      exps = exps.filter(e => e.name?.toLowerCase().includes(q) || e.id?.toLowerCase().includes(q))
    }
    const stringKeys = new Set(['id', 'status', 'startedAt', 'name'])
    exps.sort((a, b) => {
      const fallback = stringKeys.has(sortKey) ? '' : -Infinity
      const av = a[sortKey] ?? fallback
      const bv = b[sortKey] ?? fallback
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return exps
  }, [query, sortKey, sortDir, runs])

  return (
    <div className="sci-page">
      <div className="page-header">
        <div>
          <h1 className="page-title sci-title">LSTM Experiments Lab</h1>
          <p className="page-subtitle">Genuine PyTorch LSTM training runs &amp; parameter explorations on ^GSPC</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <Button
            size="sm"
            variant="outline"
            iconLeft={<RefreshCw size={14} className={loadingRuns ? 'spin' : ''} />}
            onClick={fetchRuns}
          >
            Refresh Runs
          </Button>
          <Button
            size="sm"
            variant="primary"
            iconLeft={<Play size={14} />}
            loading={training}
            onClick={handleStartTraining}
          >
            {training ? 'Training…' : 'Run New LSTM Training'}
          </Button>
          <DataProvenanceLabel type={runs.length > 0 ? 'verified' : 'pending'}>
            {runs.length > 0 ? 'Verified Database Run Logs' : 'No Runs Found'}
          </DataProvenanceLabel>
        </div>
      </div>

      <div className="sci-alert" style={{ borderLeft: '4px solid var(--teal)' }}>
        <strong>Model Policy:</strong> In compliance with the project specifications, only genuine <strong>PyTorch LSTM</strong> regression training runs are executed. No arbitrary synthetic models (e.g. ARIMA, Prophet, Holt-Winters) are fabricated.
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
        <Input
          id="exp-search"
          placeholder="Search runs by ID or name…"
          iconLeft={<Search size={14} />}
          value={query}
          onChange={e => setQuery(e.target.value)}
          fullWidth={false}
          style={{ width: '300px' }}
        />
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
          {filtered.length} training run{filtered.length !== 1 ? 's' : ''} recorded
        </span>
      </div>

      <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
        <table className="exp-table" aria-label="Experiment records">
          <thead>
            <tr>
              {[
                { key: 'id', label: 'Run ID' },
                { key: 'status', label: 'Status' },
                { key: 'startedAt', label: 'Started' },
                { key: 'epochsTrained', label: 'Epochs' },
                { key: 'bestValLoss', label: 'Best Val Loss' },
                { key: 'testRmse', label: 'Test RMSE' },
                { key: 'testMae', label: 'Test MAE' },
                { key: 'testDirectionalAccuracy', label: 'Directional Acc' },
                { key: 'trainSamples', label: 'Train Samples' },
              ].map(col => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key)}
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                >
                  {col.label} {sortKey === col.key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--text-muted)' }}>
                  No training runs recorded yet. Click <strong>"Run New LSTM Training"</strong> to initiate an asynchronous PyTorch training job.
                </td>
              </tr>
            ) : (
              filtered.map(r => (
                <tr key={r.id}>
                  <td className="exp-id font-data">
                    <Link
                      to={`/scientist/experiments/${encodeURIComponent(r.id)}`}
                      style={{ color: 'var(--terracotta)', textDecoration: 'none', fontWeight: 600 }}
                      title={`View run ${r.id}`}
                    >
                      <code>{r.id.slice(0, 8)}…</code>
                    </Link>
                  </td>
                  <td>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        background: r.status === 'completed' ? 'rgba(46, 125, 90, 0.15)' : (r.status === 'running' || r.status === 'queued' ? 'rgba(217, 119, 6, 0.15)' : 'rgba(181, 72, 58, 0.15)'),
                        color: r.status === 'completed' ? 'var(--bullish)' : (r.status === 'running' || r.status === 'queued' ? 'var(--amber)' : 'var(--bearish)')
                      }}
                    >
                      {r.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="font-data" style={{ fontSize: '11px' }}>
                    {r.startedAt ? r.startedAt.slice(0, 19).replace('T', ' ') : '—'}
                  </td>
                  <td className="font-data">{r.epochsTrained ?? '—'}</td>
                  <td className="font-data">{r.bestValLoss != null ? r.bestValLoss.toFixed(6) : '—'}</td>
                  <td className="font-data" style={{ color: 'var(--teal)' }}>
                    {r.testRmse != null ? `${(r.testRmse * 100).toFixed(3)}%` : '—'}
                  </td>
                  <td className="font-data">
                    {r.testMae != null ? `${(r.testMae * 100).toFixed(3)}%` : '—'}
                  </td>
                  <td className="font-data" style={{ fontWeight: 'bold', color: (r.testDirectionalAccuracy ?? 0) > 50 ? 'var(--bullish)' : 'inherit' }}>
                    {r.testDirectionalAccuracy != null ? `${r.testDirectionalAccuracy.toFixed(2)}%` : '—'}
                  </td>
                  <td className="font-data">{r.trainSamples ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
