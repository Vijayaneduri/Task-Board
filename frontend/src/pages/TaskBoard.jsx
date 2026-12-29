import { useEffect, useMemo, useState } from 'react'

const API_BASE = '/api/tasks'

function formatCountdown(targetIso, nowMs) {
  if (!targetIso) return null
  const diffSec = Math.ceil((new Date(targetIso).getTime() - nowMs) / 1000)
  if (diffSec <= 0) return '0s'
  const mins = Math.floor(diffSec / 60)
  const secs = diffSec % 60
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
}

function formatTimestamp(iso) {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function TaskBoard() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('Medium')
  const [estimatedTime, setEstimatedTime] = useState(15)
  const [filter, setFilter] = useState('all')
  const [globalHint, setGlobalHint] = useState(null)
  const [cardHints, setCardHints] = useState({})
  const [nowMs, setNowMs] = useState(Date.now())

  async function fetchTasks() {
    try {
      const res = await fetch(`${API_BASE}/`)
      if (!res.ok) throw new Error('Failed to load tasks')
      const data = await res.json()
      setTasks(data)
    } catch {
      setGlobalHint('The board could not reach the keeper of tasks.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTasks()
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  async function handleCreate(e) {
    e.preventDefault()
    if (!title.trim() || submitting) return
    setSubmitting(true)
    setGlobalHint(null)

    try {
      const res = await fetch(`${API_BASE}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          priority,
          estimated_time: Number(estimatedTime),
        }),
      })
      if (!res.ok) {
        setGlobalHint('The ink refused the parchment. Check your task details.')
        return
      }
      const created = await res.json()
      setTasks((prev) => [created, ...prev])
      setTitle('')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleComplete(taskId) {
    setGlobalHint(null)
    try {
      const res = await fetch(`${API_BASE}/${taskId}/complete/`, {
        method: 'POST',
      })
      const data = await res.json()
      if (!res.ok) {
        const hint = data.hint || 'Something unseen stayed your hand.'
        setCardHints((prev) => ({ ...prev, [taskId]: hint }))
        setGlobalHint(hint)
        return
      }
      setCardHints((prev) => {
        const next = { ...prev }
        delete next[taskId]
        return next
      })
      setTasks((prev) => prev.map((t) => (t.id === taskId ? data : t)))
    } catch {
      setGlobalHint('The connection wavered before the seal could break.')
    }
  }

  async function handleDelete(taskId) {
    await fetch(`${API_BASE}/${taskId}/`, { method: 'DELETE' })
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
  }

  const enrichedTasks = useMemo(() => {
    return tasks.map((t) => {
      const lockedActive = Boolean(
        t.locked_until && new Date(t.locked_until).getTime() > nowMs,
      )
      const deadlinePassed = Boolean(
        !t.is_completed &&
          t.is_odd_minute &&
          t.deadline &&
          new Date(t.deadline).getTime() < nowMs,
      )
      return {
        ...t,
        lockedActive,
        deadlinePassed,
      }
    })
  }, [tasks, nowMs])

  const stats = useMemo(() => {
    const total = enrichedTasks.length
    const completed = enrichedTasks.filter((t) => t.is_completed).length
    const locked = enrichedTasks.filter((t) => !t.is_completed && t.lockedActive).length
    const pending = total - completed
    return { total, pending, completed, locked }
  }, [enrichedTasks])

  const filteredTasks = useMemo(() => {
    if (filter === 'pending') return enrichedTasks.filter((t) => !t.is_completed)
    if (filter === 'completed') return enrichedTasks.filter((t) => t.is_completed)
    if (filter === 'locked') return enrichedTasks.filter((t) => !t.is_completed && t.lockedActive)
    return enrichedTasks
  }, [enrichedTasks, filter])

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Smart Task Board</h1>
          <p className="subtitle">
            Create tasks, mind the clock, and uncover the hidden rules of completion.
          </p>
        </div>
      </header>

      <section className="stats">
        <div className="stat-card">
          <div className="stat-label">Total</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending</div>
          <div className="stat-value">{stats.pending}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed</div>
          <div className="stat-value">{stats.completed}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Locked</div>
          <div className="stat-value">{stats.locked}</div>
        </div>
      </section>

      <form className="task-form" onSubmit={handleCreate}>
        <div className="field">
          <label htmlFor="task-title">Task Title</label>
          <input
            id="task-title"
            type="text"
            placeholder="e.g. Review architecture notes"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="task-priority">Priority</label>
          <select
            id="task-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="task-time">Estimated Time (min)</label>
          <input
            id="task-time"
            type="number"
            min="1"
            max="1440"
            value={estimatedTime}
            onChange={(e) => setEstimatedTime(e.target.value)}
            required
          />
        </div>

        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Adding...' : 'Add Task'}
        </button>
      </form>

      {globalHint && (
        <div className="hint-banner" role="alert">
          <span>Cryptic Hint: &ldquo;{globalHint}&rdquo;</span>
          <button type="button" onClick={() => setGlobalHint(null)} aria-label="Dismiss hint">
            ✕
          </button>
        </div>
      )}

      <div className="filters">
        {[
          ['all', 'All'],
          ['pending', 'Pending'],
          ['completed', 'Completed'],
          ['locked', 'Locked'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`filter-pill ${filter === key ? 'active' : ''}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="empty-state">Loading tasks...</div>
      ) : filteredTasks.length === 0 ? (
        <div className="empty-state">No tasks match this view yet.</div>
      ) : (
        <div className="task-list">
          {filteredTasks.map((task) => {
            const lockLeft = task.lockedActive
              ? formatCountdown(task.locked_until, nowMs)
              : null
            const oddLeft =
              !task.is_completed && task.is_odd_minute && task.deadline
                ? formatCountdown(task.deadline, nowMs)
                : null

            return (
              <article
                key={task.id}
                className={`task-card ${task.is_completed ? 'completed' : ''}`}
              >
                <div className="task-top">
                  <div>
                    <h2 className="task-title">{task.title}</h2>
                    <div className="badges">
                      <span className={`badge badge-${task.priority}`}>
                        {task.priority}
                      </span>
                      <span className="badge badge-neutral">
                        Est. {task.estimated_time} min
                      </span>
                      {task.lockedActive && (
                        <span className="badge badge-locked">
                          Locked • {lockLeft}
                        </span>
                      )}
                      {task.is_odd_minute && !task.is_completed && (
                        <span className="badge badge-odd">
                          {task.deadlinePassed
                            ? 'Window Elapsed'
                            : `Window • ${oddLeft}`}
                        </span>
                      )}
                      {task.is_completed && (
                        <span className="badge badge-done">Completed</span>
                      )}
                    </div>
                  </div>

                  <div className="task-actions">
                    {!task.is_completed && (
                      <button
                        type="button"
                        className="btn btn-complete"
                        onClick={() => handleComplete(task.id)}
                      >
                        Complete
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-delete"
                      onClick={() => handleDelete(task.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="task-meta">
                  <span>Created: {formatTimestamp(task.created_at)}</span>
                  {task.completed_at && (
                    <span>Completed: {formatTimestamp(task.completed_at)}</span>
                  )}
                </div>

                {cardHints[task.id] && !task.is_completed && (
                  <div className="card-hint">&ldquo;{cardHints[task.id]}&rdquo;</div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
