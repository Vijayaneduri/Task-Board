import { NavLink } from 'react-router-dom'
import { CheckSquare, Clock, LayoutGrid, Plus, ShieldCheck } from 'lucide-react'

export default function Sidebar({ onOpenAdd }) {
  return (
    <aside className="sidebar">
      <div>
        <div className="brand">
          <div className="brand-icon">
            <CheckSquare size={20} strokeWidth={2.5} />
          </div>
          <div className="brand-text">
            Smart
            <br />
            Task Board
          </div>
        </div>

        <nav className="nav-list">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <LayoutGrid size={18} />
            <span>Task Board</span>
          </NavLink>

          <button type="button" className="nav-item" onClick={onOpenAdd}>
            <Plus size={18} />
            <span>Add Task</span>
          </button>

          <NavLink
            to="/rules"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <ShieldCheck size={18} />
            <span>Rules</span>
          </NavLink>

          <NavLink
            to="/history"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Clock size={18} />
            <span>History</span>
          </NavLink>
        </nav>
      </div>

      <div className="sidebar-art">
        <svg
          width="88"
          height="88"
          viewBox="0 0 96 96"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ marginBottom: 6 }}
        >
          <rect
            x="20"
            y="18"
            width="52"
            height="64"
            rx="12"
            fill="url(#clipGrad)"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="2"
          />
          <rect x="35" y="12" width="22" height="10" rx="5" fill="#DDD6FE" />
          <path
            d="M32 38L36 42L43 34"
            stroke="#34D399"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="48" y="36" width="16" height="4" rx="2" fill="rgba(255,255,255,0.65)" />
          <path
            d="M32 52L36 56L43 48"
            stroke="#A78BFA"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="48" y="50" width="16" height="4" rx="2" fill="rgba(255,255,255,0.45)" />
          <circle cx="72" cy="70" r="14" fill="#7C3AED" stroke="#DDD6FE" strokeWidth="2" />
          <path
            d="M66 70L70 74L78 66"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <defs>
            <linearGradient id="clipGrad" x1="20" y1="18" x2="72" y2="82" gradientUnits="userSpaceOnUse">
              <stop stopColor="rgba(255,255,255,0.28)" />
              <stop offset="1" stopColor="rgba(255,255,255,0.08)" />
            </linearGradient>
          </defs>
        </svg>
        <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Smart Rule Engine</div>
        <div style={{ marginTop: 2, opacity: 0.78, fontSize: '0.75rem' }}>
          Drag cards or click actions
        </div>
      </div>
    </aside>
  )
}
