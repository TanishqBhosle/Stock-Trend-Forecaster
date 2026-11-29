import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { DataProvenanceLabel } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageSkeleton } from '@/components/ui/LoadingSkeleton'
import { DEMO_EXPERIMENTS } from '@/mocks/experiments'
import './ScientistPages.css'

export default function ExperimentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

  const [exp, setExp] = useState(() => DEMO_EXPERIMENTS.find(e => e.id === id) || null)
  const [loading, setLoading] = useState(() => !DEMO_EXPERIMENTS.some(e => e.id === id))

  useEffect(() => {
    let active = true
    async function loadRun() {
      const demoMatch = DEMO_EXPERIMENTS.find(e => e.id === id)
      if (demoMatch) {
        setExp(demoMatch)
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const res = await fetch(`${apiBase}/api/model/runs/${encodeURIComponent(id)}`)
        if (res.ok && active) {
          const data = await res.json()
          setExp({
            ...data,
            isLiveRun: true,
            architecture: data.config?.architecture || '2-layer Stacked LSTM',
            hiddenSize: data.config?.hiddenSize ?? 64,
            numLayers: data.config?.numLayers ?? 2,
            lookback: data.config?.lookback ?? 60,
            dropout: data.config?.dropout ?? 0.2,
            validationMethod: 'Chronological (80/10/10)',
            version: data.config?.version || 'lstm-v1.0',
            createdAt: data.startedAt ? data.startedAt.slice(0, 19).replace('T', ' ') : '—',
          })
        } else if (active) {
          setExp(null)
        }
      } catch {
        if (active) setExp(null)
      } finally {
        if (active) setLoading(false)
      }
    }
    loadRun()
    return () => { active = false }
  }, [id, apiBase])

  if (loading) {
    return <PageSkeleton />
  }

  if (!exp) {
    return (
      <EmptyState
        illustration="search"
        title={`Experiment not found: ${id}`}
        actionLabel="Back to experiments"
        onAction={() => navigate('/scientist/experiments')}
      />
    )
  }

  const valLossDisplay = (exp.bestValLoss ?? exp.valLoss) != null
    ? (exp.bestValLoss ?? exp.valLoss).toFixed(6)
    : '—'
  const rmseDisplay = exp.isLiveRun
    ? (exp.testRmse != null ? `${(exp.testRmse * 100).toFixed(3)}%` : '—')
    : (exp.rmse != null ? exp.rmse.toFixed(2) : '—')
  const maeDisplay = exp.isLiveRun
    ? (exp.testMae != null ? `${(exp.testMae * 100).toFixed(3)}%` : '—')
    : (exp.mae != null ? exp.mae.toFixed(2) : '—')
  const dirAccDisplay = exp.isLiveRun
    ? (exp.testDirectionalAccuracy != null ? `${exp.testDirectionalAccuracy.toFixed(2)}%` : '—')
    : (exp.directionalAccuracy != null ? `${(exp.directionalAccuracy * 100).toFixed(1)}%` : '—')

  return (
    <div className="sci-page">
      <Link to="/scientist/experiments" style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', textDecoration: 'none', marginBottom: 'var(--space-4)', display: 'inline-block' }}>
        ← Experiments
      </Link>
      <div className="page-header">
        <div>
          <h1 className="page-title sci-title">{exp.name}</h1>
          <p className="page-subtitle">
            {exp.id} · {exp.createdAt}{exp.status ? ` · ${exp.status.toUpperCase()}` : ''}
          </p>
        </div>
        <DataProvenanceLabel type={exp.isLiveRun ? 'verified' : 'illustrative'}>
          {exp.isLiveRun ? 'Verified Training Run' : 'Illustrative'}
        </DataProvenanceLabel>
      </div>

      {exp.error && (
        <div className="sci-alert" style={{ borderLeft: '4px solid var(--bearish)' }}>
          <strong>Run Error:</strong> {exp.error}
        </div>
      )}

      <section className="sci-section">
        <h2 className="sci-section-title">Configuration</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0' }}>
          {[
            ['Architecture', exp.architecture],
            ['Hidden size', exp.hiddenSize ?? '—'],
            ['Layers', exp.numLayers ?? '—'],
            ['Lookback', `${exp.lookback} days`],
            ['Dropout', exp.dropout ?? '—'],
            ['Validation method', exp.validationMethod],
            ['Version', exp.version],
            ['Epochs trained', exp.epochsTrained ?? '—'],
            ['Samples (Train/Val/Test)', exp.trainSamples != null ? `${exp.trainSamples} / ${exp.valSamples ?? '—'} / ${exp.testSamples ?? '—'}` : '—'],
            ['Created', exp.createdAt],
          ].map(([label, value]) => (
            <div key={label} className="mc-row">
              <span className="mc-label">{label}</span>
              <span className="mc-value">{value}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="sci-section">
        <h2 className="sci-section-title">Results</h2>
        <div className="results-metrics">
          {[
            { label: 'Best Val Loss', value: valLossDisplay },
            { label: 'Test RMSE', value: rmseDisplay },
            { label: 'Test MAE', value: maeDisplay },
            { label: 'Dir. accuracy', value: dirAccDisplay },
          ].map(m => (
            <div key={m.label} className="result-metric">
              <span className="rm-label">{m.label}</span>
              <span className="rm-value">{m.value}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
