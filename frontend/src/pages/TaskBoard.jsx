import { useEffect, useMemo, useState } from 'react'
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  CircleDot,
  Clock,
  HelpCircle,
  Hourglass,
  Layers,
  ListTodo,
  Lock,
  Pause,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import Sidebar from '../components/Sidebar.jsx'

const API_BASE = '/api/tasks'

function getGreeting() {
  const hr = new Date().getHours()
  if (hr < 12) return 'Good Morning!'
  if (hr < 17) return 'Good Afternoon!'
  return 'Good Evening!'
}

function formatCountdown(targetIso, nowMs) {
  if (!targetIso) return '00:00'
  const diffSec = Math.max(0, Math.ceil((new Date(targetIso).getTime() - nowMs) / 1000))
  const mins = String(Math.floor(diffSec / 60)).padStart(2, '0')
  const secs = String(diffSec % 60).padStart(2, '0')
  return `${mins}:${secs}`
}

function formatTime(iso) {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function CountdownRing({ createdIso, deadlineIso, nowMs }) {
  const totalMs = Math.max(1, new Date(deadlineIso).getTime() - new Date(createdIso).getTime())
  const leftMs = Math.max(0, new Date(deadlineIso).getTime() - nowMs)
  const pct = Math.min(1, Math.max(0, leftMs / totalMs))
  const radius = 18
  const circ = 2 * Math.PI * radius
  const dashOffset = circ * (1 - pct)

  return (
    <div className="ring-wrap" title="Odd-minute allotted time remaining">
      <svg width="44" height="44" viewBox="0 0 44 44">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0f5fe8" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        <circle cx="22" cy="22" r={radius} fill="none" stroke="#dbeafe" strokeWidth="3.5" />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 22 22)"
        />
      </svg>
      <div className="ring-label">{formatCountdown(deadlineIso, nowMs)}</div>
    </div>
  )
}

export default function TaskBoard() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [prioFilter, setPrioFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('Medium')
  const [estimatedTime, setEstimatedTime] = useState(15)
  const [submitting, setSubmitting] = useState(false)
  const [globalHint, setGlobalHint] = useState(null)
  const [cardHints, setCardHints] = useState({})
  const [dragOverCol, setDragOverCol] = useState(null)
  const [nowMs, setNowMs] = useState(Date.now())

  async function fetchTasks() {
    try {
      const res = await fetch(`${API_BASE}/`)
      if (res.ok) setTasks(await res.json())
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
      if (res.ok) {
        const created = await res.json()
        setTasks((prev) => [created, ...prev])
        setTitle('')
        setModalOpen(false)
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleStartToggle(taskId) {
    const res = await fetch(`${API_BASE}/${taskId}/start/`, { method: 'POST' })
    if (res.ok) {
      const updated = await res.json()
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)))
    }
  }

  async function handleComplete(taskId) {
    setGlobalHint(null)
    const res = await fetch(`${API_BASE}/${taskId}/complete/`, { method: 'POST' })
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
  }

  async function handleDelete(taskId) {
    await fetch(`${API_BASE}/${taskId}/`, { method: 'DELETE' })
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
  }

  function handleDragStart(e, task) {
    e.dataTransfer.setData('text/plain', String(task.id))
  }

  async function handleDrop(e, targetCol) {
    e.preventDefault()
    setDragOverCol(null)
    const taskId = Number(e.dataTransfer.getData('text/plain'))
    const task = tasks.find((t) => t.id === taskId)
    if (!task || task.is_completed) return

    if (targetCol === 'done') {
      await handleComplete(taskId)
    } else if (targetCol === 'prog' && !task.is_in_progress) {
      await handleStartToggle(taskId)
    } else if (targetCol === 'todo' && task.is_in_progress) {
      await handleStartToggle(taskId)
    }
  }

  const recentBurstCount = useMemo(() => {
    const twoMinAgo = nowMs - 2 * 60 * 1000
    return tasks.filter((t) => new Date(t.created_at).getTime() >= twoMinAgo).length
  }, [tasks, nowMs])

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tasks
      .filter((t) => !q || t.title.toLowerCase().includes(q))
      .filter((t) => prioFilter === 'All' || t.priority === prioFilter)
      .map((t) => ({
        ...t,
        lockedActive: Boolean(t.locked_until && new Date(t.locked_until).getTime() > nowMs),
      }))
  }, [tasks, search, prioFilter, nowMs])

  const todoTasks = enriched.filter((t) => !t.is_completed && !t.is_in_progress)
  const inProgressTasks = enriched.filter((t) => !t.is_completed && t.is_in_progress)
  const completedTasks = enriched.filter((t) => t.is_completed)
  const lockedCount = enriched.filter((t) => !t.is_completed && t.lockedActive).length

  return (
    <div className="app-shell">
      <Sidebar onOpenAdd={() => setModalOpen(true)} />

      <main className="main-area">
        <header className="topbar">
          <div className="greeting">
            <h1>{getGreeting()}</h1>
            <p>Manage, prioritize, and complete your tasks with smart rules.</p>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search tasks..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="bell-btn"
              title="Recent hints"
              onClick={() =>
                setGlobalHint(
                  globalHint || 'No new whispers right now. Try completing a task.',
                )
              }
            >
              <Bell size={18} />
              {globalHint && <span className="bell-dot" />}
            </button>
          </div>
        </header>

        {!loading && tasks.length === 0 ? (
          <section className="empty-hero">
            <span className="empty-hero-badge">
              <Sparkles size={14} />
              Fresh Workspace
            </span>

            <svg
              width="96"
              height="96"
              viewBox="0 0 96 96"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle cx="48" cy="48" r="44" fill="#DBEAFE" />
              <rect x="24" y="24" width="48" height="52" rx="12" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
              <path d="M35 42L40 47L50 36" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="54" y="40" width="11" height="4" rx="2" fill="#CBD5E1" />
              <path d="M35 56L40 61L50 50" stroke="#0F5FE8" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="54" y="54" width="11" height="4" rx="2" fill="#CBD5E1" />
              <circle cx="71" cy="25" r="10" fill="#0F5FE8" />
              <path d="M71 21V29M67 25H75" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            </svg>

            <h2>Every great day starts with one task.</h2>
            <p>
              Add all your tasks here and let&apos;s manage them together—prioritize
              what matters, stay ahead of the clock, and build unstoppable momentum.
            </p>

            <button
              type="button"
              className="btn-add empty-hero-cta"
              onClick={() => setModalOpen(true)}
            >
              <Plus size={18} strokeWidth={2.5} />
              <span>Add Your First Task</span>
            </button>

            <div className="empty-hero-pillars">
              <div className="pillar">
                <div className="pillar-icon">
                  <Zap size={16} />
                </div>
                <div>
                  <strong>Prioritize Smart</strong>
                  <span>Start small to unlock your highest-impact goals.</span>
                </div>
              </div>
              <div className="pillar">
                <div className="pillar-icon">
                  <Hourglass size={16} />
                </div>
                <div>
                  <strong>Mind the Clock</strong>
                  <span>Track allotted minutes with live countdown rings.</span>
                </div>
              </div>
              <div className="pillar">
                <div className="pillar-icon">
                  <CheckCircle2 size={16} />
                </div>
                <div>
                  <strong>Build Momentum</strong>
                  <span>Move cards from To Do to Completed effortlessly.</span>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            <section className="stats-bar">
              <div className="stat-card">
                <div className="stat-icon">
                  <Layers size={20} />
                </div>
                <div>
                  <div className="stat-num">{enriched.length}</div>
                  <div className="stat-label">Total Tasks</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon green">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className="stat-num">{completedTasks.length}</div>
                  <div className="stat-label">Completed</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">
                  <CircleDot size={20} />
                </div>
                <div>
                  <div className="stat-num">{inProgressTasks.length}</div>
                  <div className="stat-label">In Progress</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">
                  <Lock size={20} />
                </div>
                <div>
                  <div className="stat-num">{lockedCount}</div>
                  <div className="stat-label">Locked</div>
                </div>
              </div>

              <button
                type="button"
                className="btn-add"
                onClick={() => setModalOpen(true)}
              >
                <Plus size={17} strokeWidth={2.5} />
                <span>Add Task</span>
              </button>
            </section>

            <div className="toolbar-row">
              <div className="prio-filters">
                {['All', 'High', 'Medium', 'Low'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`pf-btn ${prioFilter === p ? 'active' : ''}`}
                    onClick={() => setPrioFilter(p)}
                  >
                    {p === 'All' ? 'All Priorities' : p}
                  </button>
                ))}
              </div>

              <div className={`burst-meter ${recentBurstCount >= 3 ? 'warn' : ''}`}>
                <Zap size={14} />
                <span>
                  Burst Window: {Math.min(recentBurstCount, 3)} / 3 added in last 2m
                  {recentBurstCount >= 3 ? ' (Next task locks 5m)' : ''}
                </span>
              </div>
            </div>

            {globalHint && (
              <div className="hint-toast" role="alert">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={16} />
                  Cryptic Hint: &ldquo;{globalHint}&rdquo;
                </span>
                <button type="button" onClick={() => setGlobalHint(null)}>
                  <X size={16} />
                </button>
              </div>
            )}

            <section className="board-grid-3">
              {/* To Do */}
              <div
                className={`column ${dragOverCol === 'todo' ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOverCol('todo')
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => handleDrop(e, 'todo')}
              >
                <div className="column-head todo">
                  <span className="col-title">
                    <ListTodo size={17} />
                    To Do ({todoTasks.length})
                  </span>
                  <button
                    type="button"
                    className="col-plus"
                    onClick={() => setModalOpen(true)}
                    title="Add Task"
                  >
                    <Plus size={15} />
                  </button>
                </div>
                <div className="column-body">
                  {loading ? (
                    <div className="empty-col">Loading...</div>
                  ) : todoTasks.length === 0 ? (
                    <div className="empty-col">No tasks in To Do</div>
                  ) : (
                    todoTasks.map((task) => (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, task)}
                        className={`k-card prio-${task.priority}`}
                      >
                        <div className="k-card-top">
                          <h3 className="k-card-title">{task.title}</h3>
                          <button
                            type="button"
                            className="k-del"
                            onClick={() => handleDelete(task.id)}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div className="k-meta-row">
                          <div className="k-badges">
                            <span className={`prio-pill ${task.priority}`}>
                              {task.priority}
                            </span>
                            <span className="time-chip">
                              <Clock size={12} /> {task.estimated_time} min
                            </span>
                          </div>

                          <div className="k-actions">
                            {task.lockedActive ? (
                              <span className="lock-pill">
                                <Lock size={12} /> {formatCountdown(task.locked_until, nowMs)}
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="icon-action"
                                  title="Move to In Progress"
                                  onClick={() => handleStartToggle(task.id)}
                                >
                                  <Play size={13} fill="currentColor" />
                                </button>
                                <button
                                  type="button"
                                  className="icon-action check"
                                  title="Complete Task"
                                  onClick={() => handleComplete(task.id)}
                                >
                                  <Check size={14} strokeWidth={2.5} />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="k-date">
                          <Calendar size={12} />
                          Created: {formatTime(task.created_at)}
                        </div>

                        {cardHints[task.id] && (
                          <div className="card-hint-box">
                            <Sparkles size={13} />
                            <span>&ldquo;{cardHints[task.id]}&rdquo;</span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* In Progress */}
              <div
                className={`column ${dragOverCol === 'prog' ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOverCol('prog')
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => handleDrop(e, 'prog')}
              >
                <div className="column-head prog">
                  <span className="col-title">
                    <CircleDot size={17} />
                    In Progress ({inProgressTasks.length})
                  </span>
                </div>
                <div className="column-body">
                  {inProgressTasks.length === 0 ? (
                    <div className="empty-col">Drag a task here or click Play</div>
                  ) : (
                    inProgressTasks.map((task) => (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, task)}
                        className={`k-card prio-${task.priority}`}
                      >
                        <div className="k-card-top">
                          <h3 className="k-card-title">{task.title}</h3>
                          <button
                            type="button"
                            className="k-del"
                            onClick={() => handleDelete(task.id)}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div className="k-meta-row">
                          <div className="k-badges">
                            <span className={`prio-pill ${task.priority}`}>
                              {task.priority}
                            </span>
                            <span className="time-chip">
                              <Clock size={12} /> {task.estimated_time} min
                            </span>
                          </div>

                          <div className="k-actions">
                            {task.is_odd_minute && task.deadline && (
                              <CountdownRing
                                createdIso={task.created_at}
                                deadlineIso={task.deadline}
                                nowMs={nowMs}
                              />
                            )}
                            <button
                              type="button"
                              className="icon-action"
                              title="Move back to To Do"
                              onClick={() => handleStartToggle(task.id)}
                            >
                              <Pause size={13} />
                            </button>
                            <button
                              type="button"
                              className="icon-action check"
                              title="Complete Task"
                              onClick={() => handleComplete(task.id)}
                            >
                              <Check size={14} strokeWidth={2.5} />
                            </button>
                          </div>
                        </div>

                        <div className="k-date">
                          <Calendar size={12} />
                          Created: {formatTime(task.created_at)}
                        </div>

                        {cardHints[task.id] && (
                          <div className="card-hint-box">
                            <Sparkles size={13} />
                            <span>&ldquo;{cardHints[task.id]}&rdquo;</span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Completed */}
              <div
                className={`column ${dragOverCol === 'done' ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOverCol('done')
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => handleDrop(e, 'done')}
              >
                <div className="column-head done">
                  <span className="col-title">
                    <CheckCircle2 size={17} />
                    Completed ({completedTasks.length})
                  </span>
                </div>
                <div className="column-body">
                  {completedTasks.length === 0 ? (
                    <div className="empty-col">No completed tasks yet</div>
                  ) : (
                    completedTasks.map((task) => (
                      <div key={task.id} className="k-card is-done">
                        <div className="k-card-top">
                          <h3 className="k-card-title">{task.title}</h3>
                          <button
                            type="button"
                            className="k-del"
                            onClick={() => handleDelete(task.id)}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div className="k-meta-row">
                          <div className="k-badges">
                            <span className={`prio-pill ${task.priority}`}>
                              {task.priority}
                            </span>
                            <span className="time-chip">
                              <Clock size={12} /> {task.estimated_time} min
                            </span>
                          </div>
                          <span className="done-circle">
                            <Check size={14} strokeWidth={3} />
                          </span>
                        </div>

                        <div className="k-date">
                          <Calendar size={12} />
                          Completed: {formatTime(task.completed_at || task.created_at)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            {/* Bottom System Rules Strip */}
            <section className="rules-strip">
              <div className="rules-strip-title">
                <ShieldCheck size={20} color="#0f5fe8" />
                <span>System Rules</span>
              </div>

              <div className="rule-mini">
                <Zap size={16} className="rule-mini-icon" />
                <div>
                  <h4>High Priority Gate</h4>
                  <p>Complete a High priority task only after at least one Low priority task.</p>
                </div>
              </div>

              <div className="rule-mini">
                <Lock size={16} className="rule-mini-icon" />
                <div>
                  <h4>Task Lock Rule</h4>
                  <p>If 3 tasks are added within 2 minutes, the 4th is locked for 5 minutes.</p>
                </div>
              </div>

              <div className="rule-mini">
                <Hourglass size={16} className="rule-mini-icon" />
                <div>
                  <h4>Odd / Even Minute Rule</h4>
                  <p>Tasks added at odd minutes must be completed within their allotted time.</p>
                </div>
              </div>

              <div className="rule-mini">
                <HelpCircle size={16} className="rule-mini-icon" />
                <div>
                  <h4>Hidden Logic</h4>
                  <p>A task may refuse to complete based on hidden logic with a cryptic hint.</p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Add New Task</h2>
              <button
                type="button"
                className="k-del"
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="modal-form" onSubmit={handleCreate}>
              <div className="m-field">
                <label htmlFor="m-title">Title</label>
                <input
                  id="m-title"
                  type="text"
                  placeholder="e.g. Review pull request"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="m-field">
                <label htmlFor="m-prio">Priority</label>
                <select
                  id="m-prio"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>

              <div className="m-field">
                <label htmlFor="m-time">Estimated Time (minutes)</label>
                <input
                  id="m-time"
                  type="number"
                  min="1"
                  max="1440"
                  value={estimatedTime}
                  onChange={(e) => setEstimatedTime(e.target.value)}
                  required
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-add" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
