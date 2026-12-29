import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Clock } from 'lucide-react'
import Sidebar from '../components/Sidebar.jsx'

export default function HistoryPage() {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState([])

  useEffect(() => {
    fetch('/api/tasks/')
      .then((r) => (r.ok ? r.json() : []))
      .then(setTasks)
  }, [])

  const completed = tasks.filter((t) => t.is_completed)

  return (
    <div className="app-shell">
      <Sidebar onOpenAdd={() => navigate('/')} />
      <main className="main-area">
        <header className="topbar">
          <div className="greeting">
            <h1>Completion History</h1>
            <p>All tasks that have successfully passed the board&apos;s rules.</p>
          </div>
        </header>

        <div className="page-card" style={{ display: 'grid', gap: '0.75rem' }}>
          {completed.length === 0 ? (
            <div className="empty-col">No completed tasks recorded yet.</div>
          ) : (
            completed.map((t) => (
              <div key={t.id} className="k-card is-done">
                <div className="k-card-top">
                  <h3 className="k-card-title">{t.title}</h3>
                  <span className="done-circle">
                    <Check size={14} strokeWidth={3} />
                  </span>
                </div>
                <div className="k-meta-row">
                  <div className="k-badges">
                    <span className={`prio-pill ${t.priority}`}>{t.priority}</span>
                    <span className="time-chip">
                      <Clock size={12} /> {t.estimated_time} min
                    </span>
                  </div>
                  <span className="k-date">
                    Completed: {new Date(t.completed_at || t.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  )
}
