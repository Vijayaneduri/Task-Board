import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Search,
  Trash2,
  Zap,
} from 'lucide-react'
import Sidebar from '../components/Sidebar.jsx'
import useIsMobile from '../hooks/useIsMobile.js'
import shared from '../styles/shared.module.css'
import styles from './HistoryPage.module.css'

const PAGE_SIZE = 10
const PRIO_ORDER = { High: 3, Medium: 2, Low: 1 }
const PRIO_CLASS = {
  High: shared.prioHigh,
  Medium: shared.prioMedium,
  Low: shared.prioLow,
}

function LowSignalIcon({ size = 13 }) {
  return (
    <svg width={size} height={Math.round(size * 0.9)} viewBox="0 0 20 18" fill="none" aria-hidden="true">
      <rect x="1.5" y="10.5" width="3" height="6" rx="1.2" fill="currentColor" />
      <rect x="6.5" y="7.5" width="3" height="9" rx="1.2" fill="currentColor" />
      <rect x="11.5" y="4.5" width="3" height="12" rx="1.2" fill="currentColor" />
      <rect x="16.5" y="1.5" width="2.5" height="15" rx="1.2" fill="currentColor" opacity="0.45" />
    </svg>
  )
}

function formatDateTime(iso) {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getVisiblePages(current, total) {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 3) return [1, 2, 3, 4, 5]
  if (current >= total - 2) return [total - 4, total - 3, total - 2, total - 1, total]
  return [current - 2, current - 1, current, current + 1, current + 2]
}

function HistoryEmptyIllustration() {
  return (
    <svg
      className={styles.emptySvg}
      viewBox="0 0 260 190"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M64 134c-18 0-30-11-30-26 0-14 11-24 25-25 4-23 23-39 48-39 20 0 38 11 46 28 7-3 15-4 23-2 23 5 39 24 39 46 0 18-13 30-31 30H64z"
        fill="#e5f0ff"
      />
      <ellipse cx="132" cy="160" rx="68" ry="8" fill="#dbeafe" opacity="0.7" />
      <path d="M180 42l8-15" stroke="#0f4dc8" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M192 52l14-9" stroke="#0f4dc8" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M195 66l16-1" stroke="#0f4dc8" strokeWidth="4.5" strokeLinecap="round" />
      <g transform="rotate(6 130 96)">
        <rect
          x="74"
          y="42"
          width="104"
          height="112"
          rx="14"
          fill="#1565e8"
          stroke="#0a3fa8"
          strokeWidth="2.5"
        />
        <rect x="84" y="53" width="84" height="92" rx="9" fill="#ffffff" />
        <path
          d="M112 36a14 14 0 0 1 28 0v4h8a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-44a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6h8v-4z"
          fill="#1d6ff2"
          stroke="#0a3fa8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="126" cy="36" r="4.5" fill="#e5f0ff" />
        <rect x="96" y="72" width="18" height="18" rx="4.5" fill="#9bc2fb" />
        <path d="M100.5 81l3.5 3.5 6.5-7" stroke="#0a3fa8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="122" y="76" width="34" height="4.5" rx="2.25" fill="#9bc2fb" />
        <rect x="122" y="84" width="22" height="3.5" rx="1.75" fill="#dbeafe" />
        <rect x="96" y="98" width="18" height="18" rx="4.5" fill="#9bc2fb" />
        <path d="M100.5 107l3.5 3.5 6.5-7" stroke="#0a3fa8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="122" y="102" width="36" height="4.5" rx="2.25" fill="#9bc2fb" />
        <rect x="122" y="110" width="20" height="3.5" rx="1.75" fill="#dbeafe" />
        <rect x="96" y="124" width="18" height="18" rx="4.5" fill="#9bc2fb" />
        <path d="M100.5 133l3.5 3.5 6.5-7" stroke="#0a3fa8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="122" y="128" width="26" height="4.5" rx="2.25" fill="#9bc2fb" />
        <rect x="122" y="136" width="16" height="3.5" rx="1.75" fill="#dbeafe" />
      </g>
      <circle cx="164" cy="136" r="24" fill="#ffffff" />
      <circle cx="164" cy="136" r="20.5" fill="#0f5fe8" />
      <path
        d="M154.5 136.5l6.5 6.5 13-13.5"
        stroke="#ffffff"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function HistoryPage() {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [prioFilter, setPrioFilter] = useState('All')
  const [sortKey, setSortKey] = useState('completed_at')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(1)

  useEffect(() => {
    fetch('/api/tasks/')
      .then((r) => (r.ok ? r.json() : []))
      .then(setTasks)
      .catch(() => setTasks([]))
      .finally(() => setLoading(false))
  }, [])

  async function handleDelete(taskId) {
    try {
      const res = await fetch(`/api/tasks/${taskId}/`, { method: 'DELETE' })
      if (res.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== taskId))
      }
    } catch {
      // Keep row intact if delete fails
    }
  }

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir(key === 'completed_at' || key === 'created_at' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  const completed = useMemo(() => tasks.filter((t) => t.is_completed), [tasks])

  const searchMatched = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? completed.filter((t) => t.title.toLowerCase().includes(q)) : completed
  }, [completed, search])

  const prioCounts = useMemo(
    () => ({
      All: searchMatched.length,
      High: searchMatched.filter((t) => t.priority === 'High').length,
      Medium: searchMatched.filter((t) => t.priority === 'Medium').length,
      Low: searchMatched.filter((t) => t.priority === 'Low').length,
    }),
    [searchMatched],
  )

  const filtered = useMemo(
    () => searchMatched.filter((t) => prioFilter === 'All' || t.priority === prioFilter),
    [searchMatched, prioFilter],
  )

  const sorted = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      if (sortKey === 'title') return a.title.localeCompare(b.title) * dir
      if (sortKey === 'priority') return ((PRIO_ORDER[a.priority] || 0) - (PRIO_ORDER[b.priority] || 0)) * dir
      if (sortKey === 'time') return (a.estimated_time - b.estimated_time) * dir
      if (sortKey === 'created_at') {
        return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * dir
      }
      const ca = new Date(a.completed_at || a.created_at).getTime()
      const cb = new Date(b.completed_at || b.created_at).getTime()
      return (ca - cb) * dir
    })
  }, [filtered, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIdx = (safePage - 1) * PAGE_SIZE
  const paginated = sorted.slice(startIdx, startIdx + PAGE_SIZE)

  return (
    <div className="app-shell">
      <Sidebar onOpenAdd={() => navigate('/', { state: { openAdd: true } })} />

      <main className={`${shared.mainArea} ${shared.waveMain}`}>
        <svg
          className={`${shared.wave} ${shared.waveTop}`}
          viewBox="0 0 1200 220"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,165 C220,175 410,120 640,125 C830,129 970,35 1200,55 L1200,0 L0,0 Z"
            fill="#f4f8ff"
          />
          <path
            d="M680,125 C860,125 990,22 1200,32 L1200,190 C1060,155 860,170 680,125 Z"
            fill="#e4f0ff"
            opacity="0.72"
          />
        </svg>

        <svg
          className={`${shared.wave} ${shared.waveBottom}`}
          viewBox="0 0 1200 180"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,140 C260,110 520,175 820,128 C995,101 1105,65 1200,72 L1200,180 L0,180 Z"
            fill="#edf4ff"
          />
        </svg>

        <div className={`${shared.waveContent} ${styles.content}`}>
          <div className={styles.headerRow}>
            <header className={`${shared.pageHeader} ${styles.headerCompact}`}>
              <div className={shared.pageHeaderIcon} aria-hidden="true">
                <Clock size={30} strokeWidth={2.3} color="#0f5fe8" />
              </div>
              <div>
                <h1>Completion History</h1>
                <p>All tasks that have successfully passed the board&apos;s rules.</p>
              </div>
            </header>

            {completed.length > 0 && (
              <div className={shared.searchBox}>
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search completed tasks..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(1)
                  }}
                />
              </div>
            )}
          </div>

          {loading ? (
            <section className={styles.panel} aria-label="Completed tasks">
              <div className={shared.emptyCol}>Loading completion history...</div>
            </section>
          ) : completed.length === 0 ? (
            <section className={styles.panel} aria-label="Completed tasks">
              <div className={styles.empty}>
                <HistoryEmptyIllustration />
                <h2>No Completed Tasks Yet</h2>
                <p>
                  Once a task is completed successfully, it will appear here
                  with details and timestamp.
                </p>
              </div>
            </section>
          ) : (
            <>
              <div className={styles.toolbar}>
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
                      {p === 'All'
                        ? `All Completed (${prioCounts.All})`
                        : `${p} (${prioCounts[p]})`}
                    </button>
                  ))}
                </div>
              </div>

              {isMobile ? (
                <section className={styles.mobileWrap} aria-label="Completed tasks">
                  {paginated.length === 0 ? (
                    <div className={styles.mobileEmpty}>
                      No completed tasks match your search or priority filter.
                    </div>
                  ) : (
                    <div className={styles.mobileList}>
                      {paginated.map((t) => (
                        <article key={t.id} className={styles.mobileCard}>
                          <div className={styles.mobileCardTop}>
                            <h3 className={styles.mobileTitle}>{t.title}</h3>
                            <button
                              type="button"
                              className={`${shared.actBtn} ${shared.actDel}`}
                              title="Delete Task"
                              onClick={() => handleDelete(t.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>

                          <div className={styles.mobileBadges}>
                            <span className={`${shared.prioPill} ${PRIO_CLASS[t.priority] || ''}`}>
                              {t.priority === 'High' && <Zap size={13} strokeWidth={2.3} />}
                              {t.priority === 'Medium' && <Layers size={13} strokeWidth={2.2} />}
                              {t.priority === 'Low' && <LowSignalIcon size={13} />}
                              <span>{t.priority}</span>
                            </span>
                            <span className={`${shared.statusPill} ${shared.statusCompleted}`}>
                              <CheckCircle2 size={13} />
                              <span>Completed</span>
                            </span>
                            <span className={shared.estTime}>
                              <Clock size={14} />
                              <span>{t.estimated_time} min</span>
                            </span>
                          </div>

                          <div className={styles.mobileDates}>
                            <span className={styles.dateCell}>
                              <Calendar size={13} />
                              <span>Created: {formatDateTime(t.created_at)}</span>
                            </span>
                            <span className={`${styles.dateCell} ${styles.dateDone}`}>
                              <CheckCircle2 size={13} />
                              <span>Done: {formatDateTime(t.completed_at || t.created_at)}</span>
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}

                  <div className={`${shared.tableFooter} ${styles.mobileFooter}`}>
                    <span className={shared.showingText}>
                      {sorted.length === 0
                        ? 'Showing 0 completed tasks'
                        : `Showing ${startIdx + 1}\u2013${Math.min(startIdx + PAGE_SIZE, sorted.length)} of ${sorted.length} completed ${sorted.length === 1 ? 'task' : 'tasks'}`}
                    </span>

                    {totalPages > 1 && (
                      <nav className={shared.pagination} aria-label="History pagination">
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
              <section className={shared.tableCard} aria-label="Completed tasks table">
                <div className={shared.tableScroll}>
                  <table className={shared.taskTable}>
                    <thead>
                      <tr>
                        <th className={shared.colLead}>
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
                        <th>Status</th>
                        <th>
                          <button
                            type="button"
                            className={`${shared.thSort} ${sortKey === 'created_at' ? shared.thSortSorted : ''}`}
                            onClick={() => handleSort('created_at')}
                          >
                            <span>Created At</span>
                            <ArrowUpDown size={13} />
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={`${shared.thSort} ${sortKey === 'completed_at' ? shared.thSortSorted : ''}`}
                            onClick={() => handleSort('completed_at')}
                          >
                            <span>Completed At</span>
                            <ArrowUpDown size={13} />
                          </button>
                        </th>
                        <th className={shared.colActionsHead}>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {paginated.length === 0 ? (
                        <tr>
                          <td colSpan={7} className={shared.tableEmptyCell}>
                            No completed tasks match your search or priority filter.
                          </td>
                        </tr>
                      ) : (
                        paginated.map((t) => (
                          <tr key={t.id}>
                            <td className={`${shared.colTitleCell} ${shared.colLead}`}>
                              <div className={shared.titleText} title={t.title}>
                                {t.title}
                              </div>
                            </td>
                            <td>
                              <span className={`${shared.prioPill} ${PRIO_CLASS[t.priority] || ''}`}>
                                {t.priority === 'High' && <Zap size={13} strokeWidth={2.3} />}
                                {t.priority === 'Medium' && <Layers size={13} strokeWidth={2.2} />}
                                {t.priority === 'Low' && <LowSignalIcon size={13} />}
                                <span>{t.priority}</span>
                              </span>
                            </td>
                            <td>
                              <span className={shared.estTime}>
                                <Clock size={14} />
                                <span>{t.estimated_time} min</span>
                              </span>
                            </td>
                            <td>
                              <span className={`${shared.statusPill} ${shared.statusCompleted}`}>
                                <CheckCircle2 size={13} />
                                <span>Completed</span>
                              </span>
                            </td>
                            <td>
                              <span className={styles.dateCell}>
                                <Calendar size={13} />
                                <span>{formatDateTime(t.created_at)}</span>
                              </span>
                            </td>
                            <td>
                              <span className={`${styles.dateCell} ${styles.dateDone}`}>
                                <CheckCircle2 size={13} />
                                <span>{formatDateTime(t.completed_at || t.created_at)}</span>
                              </span>
                            </td>
                            <td className={shared.colActionsCell}>
                              <div className={shared.actions}>
                                <button
                                  type="button"
                                  className={`${shared.actBtn} ${shared.actDel}`}
                                  title="Delete Task"
                                  onClick={() => handleDelete(t.id)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className={shared.tableFooter}>
                  <span className={shared.showingText}>
                    {sorted.length === 0
                      ? 'Showing 0 completed tasks'
                      : `Showing ${startIdx + 1}\u2013${Math.min(startIdx + PAGE_SIZE, sorted.length)} of ${sorted.length} completed ${sorted.length === 1 ? 'task' : 'tasks'}`}
                  </span>

                  {totalPages > 1 && (
                    <nav className={shared.pagination} aria-label="History pagination">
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
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
