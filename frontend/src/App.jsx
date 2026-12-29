import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import HistoryPage from './pages/HistoryPage.jsx'
import RulesPage from './pages/RulesPage.jsx'
import TaskBoard from './pages/TaskBoard.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<TaskBoard />} />
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
