import { NavLink } from 'react-router-dom'
import { CheckSquare, Clock, LayoutGrid, Plus, ShieldCheck } from 'lucide-react'
import sidebarLeaves from '../assets/sidebar-leaves.png'
import styles from './Sidebar.module.css'

export default function Sidebar({ onOpenAdd }) {
  return (
    <aside className={styles.sidebar}>
      <div>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
            <CheckSquare size={20} strokeWidth={2.5} />
          </div>
          <div className={styles.brandText}>
            Smart
            <br />
            Task Board
          </div>
        </div>

        <nav className={styles.navList}>
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
            }
          >
            <LayoutGrid size={18} />
            <span>Task Board</span>
          </NavLink>

          <button type="button" className={styles.navItem} onClick={onOpenAdd}>
            <Plus size={18} />
            <span>Add Task</span>
          </button>

          <NavLink
            to="/rules"
            className={({ isActive }) =>
              `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
            }
          >
            <ShieldCheck size={18} />
            <span>Rules</span>
          </NavLink>

          <NavLink
            to="/history"
            className={({ isActive }) =>
              `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
            }
          >
            <Clock size={18} />
            <span>History</span>
          </NavLink>
        </nav>
      </div>

      <div className={styles.botanical} aria-hidden="true">
        <img src={sidebarLeaves} alt="" className={styles.leavesImg} />
      </div>
    </aside>
  )
}
