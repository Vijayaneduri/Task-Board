import { useNavigate } from 'react-router-dom'
import { HelpCircle, Hourglass, Lock, ShieldCheck, Zap } from 'lucide-react'
import Sidebar from '../components/Sidebar.jsx'
import systemRulesClipboard from '../assets/system-rules-clipboard.png'
import shared from '../styles/shared.module.css'
import styles from './RulesPage.module.css'

const RULES = [
  {
    num: '01',
    title: '1. High Priority Gate',
    description:
      'A High priority task cannot be completed before at least one Low priority task.',
    Icon: Zap,
  },
  {
    num: '02',
    title: '2. Burst Lock Rule',
    description:
      'If 3 tasks are added within 2 minutes, the 4th task becomes \u201CLocked\u201D for 5 minutes.',
    Icon: Lock,
  },
  {
    num: '03',
    title: '3. Odd vs. Even Minute Rule',
    description:
      'Tasks added at odd minutes must be completed within their allotted estimated time.',
    Icon: Hourglass,
  },
  {
    num: '04',
    title: '4. Hidden Logic & Cryptic Hints',
    description:
      'A task may refuse to complete based on hidden logic. When completion fails, a cryptic hint is shown instead of the reason.',
    Icon: HelpCircle,
  },
]

export default function RulesPage() {
  const navigate = useNavigate()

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

        <div className={shared.waveContent}>
          <header className={shared.pageHeader}>
            <div className={shared.pageHeaderIcon} aria-hidden="true">
              <ShieldCheck size={32} strokeWidth={2.2} fill="#0f5fe8" color="#ffffff" />
            </div>
            <div>
              <h1>System Rules</h1>
              <p>How the Smart Task Board governs task creation and completion.</p>
            </div>
          </header>

          <section className={styles.layout} aria-label="Task Board Rules">
            <div className={styles.list}>
              {RULES.map(({ num, title, description, Icon }) => (
                <article key={num} className={styles.rowCard}>
                  <div className={styles.rowIcon} aria-hidden="true">
                    <Icon size={26} strokeWidth={2.1} />
                  </div>
                  <div className={styles.rowDivider} aria-hidden="true" />
                  <div className={styles.rowCopy}>
                    <h2>{title}</h2>
                    <p>{description}</p>
                  </div>
                  <span className={styles.rowNum}>{num}</span>
                </article>
              ))}
            </div>

            <div className={styles.visual}>
              <img
                src={systemRulesClipboard}
                alt="System Rules clipboard illustration"
                className={styles.illustration}
              />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
