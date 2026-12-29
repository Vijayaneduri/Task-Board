import { useNavigate } from 'react-router-dom'
import { HelpCircle, Hourglass, Lock, Zap } from 'lucide-react'
import Sidebar from '../components/Sidebar.jsx'

export default function RulesPage() {
  const navigate = useNavigate()

  return (
    <div className="app-shell">
      <Sidebar onOpenAdd={() => navigate('/')} />
      <main className="main-area">
        <header className="topbar">
          <div className="greeting">
            <h1>System Rules</h1>
            <p>How the Smart Task Board governs task creation and completion.</p>
          </div>
        </header>

        <div className="page-card" style={{ display: 'grid', gap: '0.9rem', maxWidth: 720 }}>
          <div className="rule-card">
            <div className="rule-icon">
              <Zap size={17} />
            </div>
            <div>
              <h3>1. High Priority Gate</h3>
              <p>A High priority task cannot be completed before at least one Low priority task.</p>
            </div>
          </div>
          <div className="rule-card">
            <div className="rule-icon">
              <Lock size={17} />
            </div>
            <div>
              <h3>2. Burst Lock Rule</h3>
              <p>If 3 tasks are added within 2 minutes, the 4th task becomes &ldquo;Locked&rdquo; for 5 minutes.</p>
            </div>
          </div>
          <div className="rule-card">
            <div className="rule-icon">
              <Hourglass size={17} />
            </div>
            <div>
              <h3>3. Odd vs. Even Minute Rule</h3>
              <p>Tasks added at odd minutes must be completed within their allotted estimated time.</p>
            </div>
          </div>
          <div className="rule-card">
            <div className="rule-icon">
              <HelpCircle size={17} />
            </div>
            <div>
              <h3>4. Hidden Logic &amp; Cryptic Hints</h3>
              <p>A task may refuse to complete based on hidden logic. When completion fails, a cryptic hint is shown instead of the reason.</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
