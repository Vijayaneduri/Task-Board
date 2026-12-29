import { NavLink } from 'react-router-dom'
import { CheckSquare, Clock, LayoutGrid, Plus, ShieldCheck } from 'lucide-react'
import sidebarLeaves from '../assets/sidebar-leaves.png'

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

      <div className="sidebar-botanical" aria-hidden="true">
        <img src={sidebarLeaves} alt="" className="sidebar-leaves-img" />
      </div>
    </aside>
  )
}
