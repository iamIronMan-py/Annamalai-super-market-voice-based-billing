import { useState, useEffect } from 'react'
import Sidebar from './components/Sidebar'
import Billing from './pages/Billing'
import Master from './pages/Master'
import History from './pages/History'
import './index.css'

function App() {
  const [activePage, setActivePage] = useState('billing')
  const [invoiceItems, setInvoiceItems] = useState([])
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme')
    return saved ? saved === 'dark' : true
  })

  useEffect(() => {
    localStorage.setItem('theme', darkMode ? 'dark' : 'light')
    if (darkMode) {
      document.body.classList.remove('light-theme')
    } else {
      document.body.classList.add('light-theme')
    }
  }, [darkMode])

  const toggleTheme = () => setDarkMode(!darkMode)

  return (
    <div className="app-container">
      <Sidebar 
        activePage={activePage} 
        setActivePage={setActivePage} 
        darkMode={darkMode} 
        toggleTheme={toggleTheme} 
      />
      <main className="content-area">
        <div className="fade-in">
          {activePage === 'billing' && (
            <Billing invoiceItems={invoiceItems} setInvoiceItems={setInvoiceItems} />
          )}
          {activePage === 'master' && <Master />}
          {activePage === 'history' && <History />}
        </div>
      </main>
    </div>
  )
}

export default App
