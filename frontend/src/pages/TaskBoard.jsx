import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  CircleDot,
  Clock,
  Columns3,
  HelpCircle,
  Hourglass,
  Layers,
  ListTodo,
  Lock,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import Sidebar from '../components/Sidebar.jsx'
import useIsMobile from '../hooks/useIsMobile.js'
import emptyClipboard from '../assets/empty-clipboard.png'
import shared from '../styles/shared.module.css'
import styles from './TaskBoard.module.css'

const API_BASE = '/api/tasks'
const PAGE_SIZE = 10
const PRIO_ORDER = { High: 3, Medium: 2, Low: 1 }
const STATUS_ORDER = { Locked: 4, 'In Progress': 3, 'To Do': 2, Completed: 1 }

const PRIO_CLASS = {
  High: shared.prioHigh,
  Medium: shared.prioMedium,
  Low: shared.prioLow,
}

const STATUS_CLASS = {
  'To Do': shared.statusToDo,
  'In Progress': shared.statusInProgress,
  Locked: shared.statusLocked,
  Completed: shared.statusCompleted,
}

const CARD_PRIO_CLASS = {
  Low: styles.cardLow,
  Medium: styles.cardMedium,
  High: styles.cardHigh,
}

const CARD_PILL_CLASS = {
  Low: styles.kPrioLow,
  Medium: styles.kPrioMedium,
  High: styles.kPrioHigh,
}

function LowSignalIcon({ size = 14 }) {
  return (
    <svg width={size} height={Math.round(size * 0.9)} viewBox="0 0 20 18" fill="none" aria-hidden="true">
      <rect x="1.5" y="10.5" width="3" height="6" rx="1.2" fill="currentColor" />
      <rect x="6.5" y="7.5" width="3" height="9" rx="1.2" fill="currentColor" />
      <rect x="11.5" y="4.5" width="3" height="12" rx="1.2" fill="currentColor" />
      <rect x="16.5" y="1.5" width="2.5" height="15" rx="1.2" fill="currentColor" opacity="0.45" />
    </svg>
  )
}

function getTaskStatus(task) {
  if (task.is_completed) return 'Completed'
  if (task.lockedActive) return 'Locked'
  if (task.is_in_progress) return 'In Progress'
  return 'To Do'
}

function getTaskTimerMs(task, nowMs) {
  if (task.is_completed) return null
  if (task.lockedActive && task.locked_until) {
    return {
      targetIso: task.locked_until,
      leftMs: Math.max(0, new Date(task.locked_until).getTime() - nowMs),
      kind: 'lock',
    }
  }
  if (task.is_odd_minute && task.deadline) {
    return {
      targetIso: task.deadline,
      leftMs: new Date(task.deadline).getTime() - nowMs,
      kind: 'deadline',
    }
  }
  return null
}

function getVisiblePages(current, total) {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 3) return [1, 2, 3, 4, 5]
  if (current >= total - 2) return [total - 4, total - 3, total - 2, total - 1, total]
  return [current - 2, current - 1, current, current + 1, current + 2]
}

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
    <div className={styles.ringWrap} title="Odd-minute allotted time remaining">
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
      <div className={styles.ringLabel}>{formatCountdown(deadlineIso, nowMs)}</div>
    </div>
  )
}

export default function TaskBoard() {
  const isMobile = useIsMobile()
  const location = useLocation()
  const navigate = useNavigate()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [prioFilter, setPrioFilter] = useState('All')
  const [viewMode, setViewMode] = useState('table')
  const [sortKey, setSortKey] = useState(null)
  const [sortDir, setSortDir] = useState('asc')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('Medium')
  const [estimatedTime, setEstimatedTime] = useState(15)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [globalHint, setGlobalHint] = useState(null)
  const [cardHints, setCardHints] = useState({})
  const [dragOverCol, setDragOverCol] = useState(null)
  const [nowMs, setNowMs] = useState(Date.now())

  async function fetchTasks() {
    try {
      const res = await fetch(`${API_BASE}/`)
      if (res.ok) setTasks(await res.json())
    } catch {
      setGlobalHint('Could not reach the server. Please check that the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTasks()
  }, [])

  useEffect(() => {
    if (location.state?.openAdd) {
      setFormError('')
      setModalOpen(true)
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.state, location.pathname, navigate])

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!modalOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setModalOpen(false)
        setFormError('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalOpen])

  async function handleCreate(e) {
    e.preventDefault()
    if (submitting) return
    const trimmed = title.trim()
    const mins = Number(estimatedTime)
    if (!trimmed) {
      setFormError('Please enter a task title.')
      return
    }
    if (!Number.isInteger(mins) || mins < 1 || mins > 1440) {
      setFormError('Estimated time must be a whole number between 1 and 1440 minutes.')
      return
    }

    setFormError('')
    setSubmitting(true)
    setGlobalHint(null)

    try {
      const res = await fetch(`${API_BASE}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmed,
          priority,
          estimated_time: mins,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const msg =
          data?.title?.[0] ||
          data?.estimated_time?.[0] ||
          data?.priority?.[0] ||
          data?.non_field_errors?.[0] ||
          'Could not create task. Please check your inputs.'
        setFormError(msg)
        return
      }
      setTasks((prev) => [data, ...prev])
      setTitle('')
      setFormError('')
      setModalOpen(false)
    } catch {
      setFormError('Network error while creating task. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleStartToggle(taskId) {
    try {
      const res = await fetch(`${API_BASE}/${taskId}/start/`, { method: 'POST' })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const hint = data?.hint || 'Something unseen stayed your hand.'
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
      setGlobalHint('Network error while updating task status.')
    }
  }

  async function handleComplete(taskId) {
    setGlobalHint(null)
    try {
      const res = await fetch(`${API_BASE}/${taskId}/complete/`, { method: 'POST' })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const hint = data?.hint || 'Something unseen stayed your hand.'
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
      setGlobalHint('Network error while completing task.')
    }
  }

  async function handleDelete(taskId) {
    try {
      const res = await fetch(`${API_BASE}/${taskId}/`, { method: 'DELETE' })
      if (!res.ok) {
        setGlobalHint('Could not delete task. Please try again.')
        return
      }
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
      setSelectedIds((prev) => prev.filter((id) => id !== taskId))
    } catch {
      setGlobalHint('Network error while deleting task.')
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return
    const ids = [...selectedIds]
    try {
      const results = await Promise.all(
        ids.map(async (id) => {
          const res = await fetch(`${API_BASE}/${id}/`, { method: 'DELETE' })
          return res.ok ? id : null
        }),
      )
      const deletedSet = new Set(results.filter((id) => id !== null))
      setTasks((prev) => prev.filter((t) => !deletedSet.has(t.id)))
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)))
    } catch {
      setGlobalHint('Network error while deleting selected tasks.')
    }
  }

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
    setPage(1)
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

  const allWithMeta = useMemo(
    () =>
      tasks.map((t) => ({
        ...t,
        lockedActive: Boolean(t.locked_until && new Date(t.locked_until).getTime() > nowMs),
      })),
    [tasks, nowMs],
  )

  const stats = useMemo(
    () => ({
      total: allWithMeta.length,
      completed: allWithMeta.filter((t) => t.is_completed).length,
      inProgress: allWithMeta.filter((t) => !t.is_completed && t.is_in_progress).length,
      locked: allWithMeta.filter((t) => !t.is_completed && t.lockedActive).length,
    }),
    [allWithMeta],
  )

  const searchMatched = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? allWithMeta.filter((t) => t.title.toLowerCase().includes(q)) : allWithMeta
  }, [allWithMeta, search])

  const prioCounts = useMemo(
    () => ({
      All: searchMatched.length,
      High: searchMatched.filter((t) => t.priority === 'High').length,
      Medium: searchMatched.filter((t) => t.priority === 'Medium').length,
      Low: searchMatched.filter((t) => t.priority === 'Low').length,
    }),
    [searchMatched],
  )

  const enriched = useMemo(
    () => searchMatched.filter((t) => prioFilter === 'All' || t.priority === prioFilter),
    [searchMatched, prioFilter],
  )

  const sortedTasks = useMemo(() => {
    if (!sortKey) return enriched
    const dir = sortDir === 'asc' ? 1 : -1
    return [...enriched].sort((a, b) => {
      if (sortKey === 'title') return a.title.localeCompare(b.title) * dir
      if (sortKey === 'priority') return ((PRIO_ORDER[a.priority] || 0) - (PRIO_ORDER[b.priority] || 0)) * dir
      if (sortKey === 'time') return (a.estimated_time - b.estimated_time) * dir
      if (sortKey === 'status') {
        return ((STATUS_ORDER[getTaskStatus(a)] || 0) - (STATUS_ORDER[getTaskStatus(b)] || 0)) * dir
      }
      if (sortKey === 'timer') {
        const ta = getTaskTimerMs(a, nowMs)
        const tb = getTaskTimerMs(b, nowMs)
        const va = ta ? ta.leftMs : Number.POSITIVE_INFINITY
        const vb = tb ? tb.leftMs : Number.POSITIVE_INFINITY
        return (va - vb) * dir
      }
      return 0
    })
  }, [enriched, sortKey, sortDir, nowMs])

  const totalPages = Math.max(1, Math.ceil(sortedTasks.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIdx = (safePage - 1) * PAGE_SIZE
  const paginatedTasks = sortedTasks.slice(startIdx, startIdx + PAGE_SIZE)
  const pageIds = paginatedTasks.map((t) => t.id)
  const allPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id))

  function toggleSelectAllPage() {
    if (allPageSelected) {
      const pageIdSet = new Set(pageIds)
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)))
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])))
    }
  }

  function toggleSelectRow(taskId) {
    setSelectedIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId],
    )
  }

  const todoTasks = enriched.filter((t) => !t.is_completed && !t.is_in_progress)
  const inProgressTasks = enriched.filter((t) => !t.is_completed && t.is_in_progress)
  const completedTasks = enriched.filter((t) => t.is_completed)
  const effectiveView = isMobile ? 'board' : viewMode

  return (
    <div className="app-shell">
      <Sidebar onOpenAdd={() => setModalOpen(true)} />

      <main className={shared.mainArea}>
        <header className={styles.topbar}>
          <div className={styles.greeting}>
            <h1>
              <span className={styles.waveEmoji} aria-hidden="true">👋</span> {getGreeting()}
            </h1>
            <p>Manage, prioritize, and complete your tasks with smart rules.</p>
          </div>

          <div className={styles.topbarActions}>
            <div className={shared.searchBox}>
              <Search size={16} />
              <input
                type="text"
                placeholder="Search tasks..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
            </div>
          </div>
        </header>

        {!loading && tasks.length === 0 ? (
          <section className={styles.emptyHero}>
            <span className={styles.emptyHeroBadge}>
              <Sparkles size={14} />
              Fresh Workspace
            </span>

            <img
              src={emptyClipboard}
              alt="Smart Task Board"
              className={styles.emptyHeroImg}
            />

            <h2>
              Every great day starts with{' '}
              <span className={styles.heroHighlight}>one task.</span>
            </h2>
            <p>
              Add all your tasks here and let&apos;s manage them together—prioritize
              what matters, stay ahead of the clock, and build unstoppable momentum.
            </p>

            <button
              type="button"
              className={`${shared.btnAdd} ${styles.emptyHeroCta}`}
              onClick={() => setModalOpen(true)}
            >
              <Plus size={18} strokeWidth={2.5} />
              <span>Add Your First Task</span>
            </button>

            <div className={styles.emptyHeroPillars}>
              <div className={styles.pillar}>
                <div className={styles.pillarIcon}>
                  <Zap size={16} />
                </div>
                <div>
                  <strong>Prioritize Smart</strong>
                  <span>Start small to unlock your highest-impact goals.</span>
                </div>
              </div>
              <div className={styles.pillar}>
                <div className={styles.pillarIcon}>
                  <Hourglass size={16} />
                </div>
                <div>
                  <strong>Mind the Clock</strong>
                  <span>Track allotted minutes with live countdown rings.</span>
                </div>
              </div>
              <div className={styles.pillar}>
                <div className={styles.pillarIcon}>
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
            <section className={styles.statsBar}>
              <div className={`${styles.statCard} ${styles.tintBlue}`}>
                <div className={styles.statIcon}>
                  <Layers size={21} />
                </div>
                <div>
                  <div className={styles.statNum}>{stats.total}</div>
                  <div className={styles.statLabel}>Total Tasks</div>
                </div>
              </div>
              <div className={`${styles.statCard} ${styles.tintGreen}`}>
                <div className={`${styles.statIcon} ${styles.statIconGreen}`}>
                  <CheckCircle2 size={21} />
                </div>
                <div>
                  <div className={styles.statNum}>{stats.completed}</div>
                  <div className={styles.statLabel}>Completed</div>
                </div>
              </div>
              <div className={`${styles.statCard} ${styles.tintSky}`}>
                <div className={styles.statIcon}>
                  <Clock size={21} />
                </div>
                <div>
                  <div className={styles.statNum}>{stats.inProgress}</div>
                  <div className={styles.statLabel}>In Progress</div>
                </div>
              </div>
              <div className={`${styles.statCard} ${styles.tintViolet}`}>
                <div className={`${styles.statIcon} ${styles.statIconViolet}`}>
                  <Lock size={21} />
                </div>
                <div>
                  <div className={styles.statNum}>{stats.locked}</div>
                  <div className={styles.statLabel}>Locked</div>
                </div>
              </div>
            </section>

            <div className={styles.toolbarRow}>
              <div className={shared.prioFilters}>
                {['All', 'High', 'Medium', 'Low'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`${shared.pfBtn} ${prioFilter === p ? shared.pfBtnActive : ''}`}
                    onClick={() => {
                      setPrioFilter(p)
                      setPage(1)
                    }}
                  >
                    {p === 'All' ? `All Tasks (${prioCounts.All})` : `${p} (${prioCounts[p]})`}
                  </button>
                ))}
              </div>

              <div className={styles.toolbarRight}>
                {!isMobile && (
                  <div className={styles.viewToggle} role="tablist" aria-label="Task view mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === 'table'}
                      className={`${styles.vtBtn} ${viewMode === 'table' ? styles.vtBtnActive : ''}`}
                      onClick={() => setViewMode('table')}
                    >
                      <Table2 size={16} />
                      <span>Table View</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === 'board'}
                      className={`${styles.vtBtn} ${viewMode === 'board' ? styles.vtBtnActive : ''}`}
                      onClick={() => setViewMode('board')}
                    >
                      <Columns3 size={16} />
                      <span>Board View</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className={`${shared.btnAdd} ${styles.toolbarAddBtn}`}
                  onClick={() => setModalOpen(true)}
                >
                  <Plus size={17} strokeWidth={2.5} />
                  <span>Add Task</span>
                </button>
              </div>
            </div>

            {effectiveView === 'board' && (
              <div className={styles.boardMetaBar}>
                <span className={`${styles.burstInline} ${recentBurstCount >= 3 ? styles.burstWarn : ''}`}>
                  <Zap size={12} />
                  <span>
                    Burst {Math.min(recentBurstCount, 3)}/3 (2m)
                    {recentBurstCount >= 3 ? ' · Next locks 5m' : ''}
                  </span>
                </span>
              </div>
            )}

            {globalHint && (
              <div className={styles.hintToast} role="alert">
                <span className={styles.hintToastText}>
                  <Sparkles size={16} />
                  Cryptic Hint: &ldquo;{globalHint}&rdquo;
                </span>
                <button type="button" onClick={() => setGlobalHint(null)}>
                  <X size={16} />
                </button>
              </div>
            )}

            {effectiveView === 'table' ? (
              <section className={shared.tableCard} aria-label="Tasks table">
                <div className={shared.tableScroll}>
                  <table className={shared.taskTable}>
                    <thead>
                      <tr>
                        <th className={shared.colCheck}>
                          <input
                            type="checkbox"
                            className={styles.tCheck}
                            aria-label="Select all tasks on this page"
                            checked={allPageSelected}
                            onChange={toggleSelectAllPage}
                          />
                        </th>
                        <th>
                          <button
                            type="button"
                            className={`${shared.thSort} ${sortKey === 'title' ? shared.thSortSorted : ''}`}
                            onClick={() => handleSort('title')}
                          >
                            <span>Task</span>
                            <ArrowUpDown size={13} />
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={`${shared.thSort} ${sortKey === 'priority' ? shared.thSortSorted : ''}`}
                            onClick={() => handleSort('priority')}
                          >
                            <span>Priority</span>
                            <ArrowUpDown size={13} />
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={`${shared.thSort} ${sortKey === 'time' ? shared.thSortSorted : ''}`}
                            onClick={() => handleSort('time')}
                          >
                            <span>Est. Time</span>
                            <ArrowUpDown size={13} />
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={`${shared.thSort} ${sortKey === 'status' ? shared.thSortSorted : ''}`}
                            onClick={() => handleSort('status')}
                          >
                            <span>Status</span>
                            <ArrowUpDown size={13} />
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={`${shared.thSort} ${sortKey === 'timer' ? shared.thSortSorted : ''}`}
                            onClick={() => handleSort('timer')}
                          >
                            <span>Timer</span>
                            <ArrowUpDown size={13} />
                          </button>
                        </th>
                        <th className={shared.colActionsHead}>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {loading ? (
                        <tr>
                          <td colSpan={7} className={shared.tableEmptyCell}>
                            Loading tasks...
                          </td>
                        </tr>
                      ) : paginatedTasks.length === 0 ? (
                        <tr>
                          <td colSpan={7} className={shared.tableEmptyCell}>
                            No tasks match your current search or priority filter.
                          </td>
                        </tr>
                      ) : (
                        paginatedTasks.map((task) => {
                          const status = getTaskStatus(task)
                          const timer = getTaskTimerMs(task, nowMs)
                          const isExpired = timer && timer.kind === 'deadline' && timer.leftMs <= 0
                          const isSelected = selectedIds.includes(task.id)

                          return (
                            <tr key={task.id} className={isSelected ? shared.rowSelected : ''}>
                              <td className={shared.colCheck}>
                                <input
                                  type="checkbox"
                                  className={styles.tCheck}
                                  aria-label={`Select ${task.title}`}
                                  checked={isSelected}
                                  onChange={() => toggleSelectRow(task.id)}
                                />
                              </td>
                              <td className={shared.colTitleCell}>
                                <div className={shared.titleText} title={task.title}>
                                  {task.title}
                                </div>
                                {cardHints[task.id] && (
                                  <div className={styles.tHintInline}>
                                    <Sparkles size={12} />
                                    <span>&ldquo;{cardHints[task.id]}&rdquo;</span>
                                  </div>
                                )}
                              </td>
                              <td>
                                <span className={`${shared.prioPill} ${PRIO_CLASS[task.priority] || ''}`}>
                                  {task.priority === 'High' && <Zap size={13} strokeWidth={2.3} />}
                                  {task.priority === 'Medium' && <Layers size={13} strokeWidth={2.2} />}
                                  {task.priority === 'Low' && <LowSignalIcon size={13} />}
                                  <span>{task.priority}</span>
                                </span>
                              </td>
                              <td>
                                <span className={shared.estTime}>
                                  <Clock size={14} />
                                  <span>{task.estimated_time} min</span>
                                </span>
                              </td>
                              <td>
                                <span className={`${shared.statusPill} ${STATUS_CLASS[status] || ''}`}>
                                  {status === 'To Do' && <ListTodo size={13} />}
                                  {status === 'In Progress' && <CircleDashed size={13} />}
                                  {status === 'Locked' && <Lock size={13} />}
                                  {status === 'Completed' && <CheckCircle2 size={13} />}
                                  <span>{status}</span>
                                </span>
                              </td>
                              <td>
                                {timer ? (
                                  <span
                                    className={`${styles.timerPill} ${isExpired ? styles.timerExpired : ''} ${timer.kind === 'lock' ? styles.timerLock : ''}`}
                                    title={
                                      timer.kind === 'lock'
                                        ? 'Lock countdown'
                                        : 'Odd-minute allotted time remaining'
                                    }
                                  >
                                    <Clock size={13} />
                                    <span>{formatCountdown(timer.targetIso, nowMs)}</span>
                                  </span>
                                ) : (
                                  <span className={styles.timerDash}>&mdash;</span>
                                )}
                              </td>
                              <td className={shared.colActionsCell}>
                                <div className={shared.actions}>
                                  {task.is_completed ? (
                                    <span className={styles.tDoneBadge} title="Completed">
                                      <Check size={14} strokeWidth={2.8} />
                                    </span>
                                  ) : task.lockedActive ? (
                                    <span className={styles.tLockBtn} title="Locked">
                                      <Lock size={14} />
                                    </span>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        className={`${shared.actBtn} ${shared.actPlay}`}
                                        title={
                                          task.is_in_progress
                                            ? 'Move back to To Do'
                                            : 'Move to In Progress'
                                        }
                                        onClick={() => handleStartToggle(task.id)}
                                      >
                                        {task.is_in_progress ? (
                                          <Pause size={13} fill="currentColor" />
                                        ) : (
                                          <Play size={13} fill="currentColor" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        className={`${shared.actBtn} ${shared.actCheck}`}
                                        title="Complete Task"
                                        onClick={() => handleComplete(task.id)}
                                      >
                                        <Check size={14} strokeWidth={2.6} />
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    className={`${shared.actBtn} ${shared.actDel}`}
                                    title="Delete Task"
                                    onClick={() => handleDelete(task.id)}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className={shared.tableFooter}>
                  <div className={styles.tableFooterLeft}>
                    {selectedIds.length > 0 ? (
                      <div className={styles.bulkBar}>
                        <span>{selectedIds.length} selected</span>
                        <button
                          type="button"
                          className={styles.bulkDelBtn}
                          onClick={handleBulkDelete}
                        >
                          <Trash2 size={13} />
                          <span>Delete Selected</span>
                        </button>
                      </div>
                    ) : (
                      <span className={shared.showingText}>
                        {sortedTasks.length === 0
                          ? 'Showing 0 tasks'
                          : `Showing ${startIdx + 1}\u2013${Math.min(startIdx + PAGE_SIZE, sortedTasks.length)} of ${sortedTasks.length} ${sortedTasks.length === 1 ? 'task' : 'tasks'}`}
                      </span>
                    )}

                    <span className={`${styles.burstInline} ${recentBurstCount >= 3 ? styles.burstWarn : ''}`}>
                      <Zap size={12} />
                      <span>
                        Burst {Math.min(recentBurstCount, 3)}/3 (2m)
                        {recentBurstCount >= 3 ? ' · Next locks 5m' : ''}
                      </span>
                    </span>
                  </div>

                  {totalPages > 1 && (
                    <nav className={shared.pagination} aria-label="Task pagination">
                      <button
                        type="button"
                        className={shared.pgBtn}
                        aria-label="Previous page"
                        disabled={safePage === 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft size={15} />
                      </button>
                      {getVisiblePages(safePage, totalPages).map((num) => (
                        <button
                          key={num}
                          type="button"
                          className={`${shared.pgBtn} ${safePage === num ? shared.pgBtnActive : ''}`}
                          onClick={() => setPage(num)}
                        >
                          {num}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={shared.pgBtn}
                        aria-label="Next page"
                        disabled={safePage === totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        <ChevronRight size={15} />
                      </button>
                    </nav>
                  )}
                </div>
              </section>
            ) : (
              <>
                <section className={styles.boardGrid3}>
                  {/* To Do */}
                  <div
                    className={`${styles.column} ${dragOverCol === 'todo' ? styles.dragOver : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragOverCol('todo')
                    }}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => handleDrop(e, 'todo')}
                  >
                    <div className={`${styles.columnHead} ${styles.headTodo}`}>
                      <span className={styles.colTitle}>
                        <ListTodo size={17} />
                        To Do ({todoTasks.length})
                      </span>
                      <button
                        type="button"
                        className={styles.colPlus}
                        onClick={() => setModalOpen(true)}
                        title="Add Task"
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                    <div className={styles.columnBody}>
                      {loading ? (
                        <div className={shared.emptyCol}>Loading...</div>
                      ) : todoTasks.length === 0 ? (
                        <div className={shared.emptyCol}>No tasks in To Do</div>
                      ) : (
                        todoTasks.map((task) => (
                          <div
                            key={task.id}
                            draggable={!task.lockedActive}
                            onDragStart={(e) => handleDragStart(e, task)}
                            className={`${styles.kCard} ${CARD_PRIO_CLASS[task.priority] || ''}`}
                          >
                            <div className={styles.kCardTop}>
                              <h3 className={styles.kCardTitle}>{task.title}</h3>
                              <button
                                type="button"
                                className={styles.kDel}
                                onClick={() => handleDelete(task.id)}
                                title="Delete"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>

                            <div className={styles.kMetaRow}>
                              <div className={styles.kBadges}>
                                <span className={`${styles.kPrioPill} ${CARD_PILL_CLASS[task.priority] || ''}`}>
                                  {task.priority}
                                </span>
                                <span className={styles.timeChip}>
                                  <Clock size={12} /> {task.estimated_time} min
                                </span>
                              </div>

                              <div className={styles.kActions}>
                                {task.lockedActive ? (
                                  <span className={styles.lockPill}>
                                    <Lock size={12} /> {formatCountdown(task.locked_until, nowMs)}
                                  </span>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      className={styles.iconAction}
                                      title="Move to In Progress"
                                      onClick={() => handleStartToggle(task.id)}
                                    >
                                      <Play size={13} fill="currentColor" />
                                    </button>
                                    <button
                                      type="button"
                                      className={`${styles.iconAction} ${styles.iconActionCheck}`}
                                      title="Complete Task"
                                      onClick={() => handleComplete(task.id)}
                                    >
                                      <Check size={14} strokeWidth={2.5} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className={styles.kDate}>
                              <Calendar size={12} />
                              Created: {formatTime(task.created_at)}
                            </div>

                            {cardHints[task.id] && (
                              <div className={styles.cardHintBox}>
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
                    className={`${styles.column} ${dragOverCol === 'prog' ? styles.dragOver : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragOverCol('prog')
                    }}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => handleDrop(e, 'prog')}
                  >
                    <div className={`${styles.columnHead} ${styles.headProg}`}>
                      <span className={styles.colTitle}>
                        <CircleDot size={17} />
                        In Progress ({inProgressTasks.length})
                      </span>
                    </div>
                    <div className={styles.columnBody}>
                      {inProgressTasks.length === 0 ? (
                        <div className={shared.emptyCol}>Drag a task here or click Play</div>
                      ) : (
                        inProgressTasks.map((task) => (
                          <div
                            key={task.id}
                            draggable={!task.lockedActive}
                            onDragStart={(e) => handleDragStart(e, task)}
                            className={`${styles.kCard} ${CARD_PRIO_CLASS[task.priority] || ''}`}
                          >
                            <div className={styles.kCardTop}>
                              <h3 className={styles.kCardTitle}>{task.title}</h3>
                              <button
                                type="button"
                                className={styles.kDel}
                                onClick={() => handleDelete(task.id)}
                                title="Delete"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>

                            <div className={styles.kMetaRow}>
                              <div className={styles.kBadges}>
                                <span className={`${styles.kPrioPill} ${CARD_PILL_CLASS[task.priority] || ''}`}>
                                  {task.priority}
                                </span>
                                <span className={styles.timeChip}>
                                  <Clock size={12} /> {task.estimated_time} min
                                </span>
                              </div>

                              <div className={styles.kActions}>
                                {task.is_odd_minute && task.deadline && (
                                  <CountdownRing
                                    createdIso={task.created_at}
                                    deadlineIso={task.deadline}
                                    nowMs={nowMs}
                                  />
                                )}
                                <button
                                  type="button"
                                  className={styles.iconAction}
                                  title="Move back to To Do"
                                  onClick={() => handleStartToggle(task.id)}
                                >
                                  <Pause size={13} />
                                </button>
                                <button
                                  type="button"
                                  className={`${styles.iconAction} ${styles.iconActionCheck}`}
                                  title="Complete Task"
                                  onClick={() => handleComplete(task.id)}
                                >
                                  <Check size={14} strokeWidth={2.5} />
                                </button>
                              </div>
                            </div>

                            <div className={styles.kDate}>
                              <Calendar size={12} />
                              Created: {formatTime(task.created_at)}
                            </div>

                            {cardHints[task.id] && (
                              <div className={styles.cardHintBox}>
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
                    className={`${styles.column} ${dragOverCol === 'done' ? styles.dragOver : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragOverCol('done')
                    }}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => handleDrop(e, 'done')}
                  >
                    <div className={`${styles.columnHead} ${styles.headDone}`}>
                      <span className={styles.colTitle}>
                        <CheckCircle2 size={17} />
                        Completed ({completedTasks.length})
                      </span>
                    </div>
                    <div className={styles.columnBody}>
                      {completedTasks.length === 0 ? (
                        <div className={shared.emptyCol}>No completed tasks yet</div>
                      ) : (
                        completedTasks.map((task) => (
                          <div key={task.id} className={`${styles.kCard} ${styles.isDone}`}>
                            <div className={styles.kCardTop}>
                              <h3 className={styles.kCardTitle}>{task.title}</h3>
                              <button
                                type="button"
                                className={styles.kDel}
                                onClick={() => handleDelete(task.id)}
                                title="Delete"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>

                            <div className={styles.kMetaRow}>
                              <div className={styles.kBadges}>
                                <span className={`${styles.kPrioPill} ${CARD_PILL_CLASS[task.priority] || ''}`}>
                                  {task.priority}
                                </span>
                                <span className={styles.timeChip}>
                                  <Clock size={12} /> {task.estimated_time} min
                                </span>
                              </div>
                              <span className={styles.doneCircle}>
                                <Check size={14} strokeWidth={3} />
                              </span>
                            </div>

                            <div className={styles.kDate}>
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
                <section className={styles.rulesStrip}>
                  <div className={styles.rulesStripTitle}>
                    <ShieldCheck size={20} color="#0f5fe8" />
                    <span>System Rules</span>
                  </div>

                  <div className={styles.ruleMini}>
                    <Zap size={16} className={styles.ruleMiniIcon} />
                    <div>
                      <h4>High Priority Gate</h4>
                      <p>Complete a High priority task only after at least one Low priority task.</p>
                    </div>
                  </div>

                  <div className={styles.ruleMini}>
                    <Lock size={16} className={styles.ruleMiniIcon} />
                    <div>
                      <h4>Task Lock Rule</h4>
                      <p>If 3 tasks are added within 2 minutes, the 4th is locked for 5 minutes.</p>
                    </div>
                  </div>

                  <div className={styles.ruleMini}>
                    <Hourglass size={16} className={styles.ruleMiniIcon} />
                    <div>
                      <h4>Odd / Even Minute Rule</h4>
                      <p>Tasks added at odd minutes must be completed within their allotted time.</p>
                    </div>
                  </div>

                  <div className={styles.ruleMini}>
                    <HelpCircle size={16} className={styles.ruleMiniIcon} />
                    <div>
                      <h4>Hidden Logic</h4>
                      <p>A task may refuse to complete based on hidden logic with a cryptic hint.</p>
                    </div>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>

      {modalOpen && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="m-dialog-title"
        >
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <svg
              className={styles.modalWave}
              viewBox="0 0 600 140"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M270,130 C370,120 430,28 600,10 L600,0 L270,0 Z"
                fill="#edf4ff"
                opacity="0.7"
              />
              <path
                d="M350,120 C450,102 500,25 600,18 L600,0 L350,0 Z"
                fill="#dbeafe"
                opacity="0.45"
              />
            </svg>

            <div className={styles.modalHead}>
              <div className={styles.modalHeadLeft}>
                <div className={styles.modalHeadIcon} aria-hidden="true">
                  <span className={styles.modalHeadIconInner}>
                    <Plus size={16} strokeWidth={3} />
                  </span>
                </div>
                <div>
                  <h2 id="m-dialog-title">Add New Task</h2>
                  <p>Create a new task to add to your board</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalClose}
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>

            <form className={styles.modalForm} onSubmit={handleCreate}>
              <div className={styles.mField}>
                <label htmlFor="m-title">
                  Title <span className={styles.reqStar}>*</span>
                </label>
                <div className={styles.mInputWrap}>
                  <Pencil size={17} className={styles.mInputIcon} aria-hidden="true" />
                  <input
                    id="m-title"
                    type="text"
                    maxLength={120}
                    placeholder="e.g. Review pull request"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className={styles.mField}>
                <span className={styles.mLabel} id="m-prio-label">
                  Priority <span className={styles.reqStar}>*</span>
                </span>
                <div
                  className={styles.prioRadioGroup}
                  role="radiogroup"
                  aria-labelledby="m-prio-label"
                >
                  {[
                    {
                      level: 'Low',
                      icon: (
                        <svg width="20" height="18" viewBox="0 0 20 18" fill="none" aria-hidden="true">
                          <rect x="1.5" y="10.5" width="3" height="6" rx="1.2" fill="#60a5fa" />
                          <rect x="6.5" y="7.5" width="3" height="9" rx="1.2" fill="#60a5fa" />
                          <rect x="11.5" y="4.5" width="3" height="12" rx="1.2" fill="#60a5fa" />
                          <rect x="16.5" y="1.5" width="2.5" height="15" rx="1.2" fill="#93c5fd" />
                        </svg>
                      ),
                    },
                    {
                      level: 'Medium',
                      icon: <Layers size={20} strokeWidth={2.1} color="#0f6fff" aria-hidden="true" />,
                    },
                    {
                      level: 'High',
                      icon: <Zap size={20} strokeWidth={2.1} color="#0f6fff" aria-hidden="true" />,
                    },
                  ].map(({ level, icon }) => (
                    <label
                      key={level}
                      className={`${styles.prioRadio} ${priority === level ? styles.prioRadioActive : ''}`}
                    >
                      <input
                        type="radio"
                        name="priority"
                        value={level}
                        checked={priority === level}
                        onChange={(e) => setPriority(e.target.value)}
                      />
                      {icon}
                      <span>{level}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className={styles.mField}>
                <label htmlFor="m-time">
                  Estimated Time (minutes) <span className={styles.reqStar}>*</span>
                </label>
                <div className={styles.mInputWrap}>
                  <Clock size={18} className={styles.mInputIcon} aria-hidden="true" />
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
              </div>

              {formError && (
                <div className={styles.formError} role="alert">
                  {formError}
                </div>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.btnGhost}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`${shared.btnAdd} ${styles.modalSubmit}`}
                  disabled={submitting}
                >
                  <Check size={17} strokeWidth={2.7} />
                  <span>{submitting ? 'Creating...' : 'Create Task'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
