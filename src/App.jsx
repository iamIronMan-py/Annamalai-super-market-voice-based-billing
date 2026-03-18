import { useState } from 'react'
import Sidebar from './components/Sidebar'
import Billing from './pages/Billing'
import Master from './pages/Master'
import History from './pages/History'
import './index.css'

function App() {
  const [activePage, setActivePage] = useState('billing')

  // ✅ Invoice state lives here so it persists when switching tabs
  const [invoiceItems, setInvoiceItems] = useState([])

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%' }}>
      <Sidebar activePage={activePage} setActivePage={setActivePage} />
      <main style={{ flex: 1, overflowY: 'auto', backgroundColor: 'var(--bg-primary)' }}>
        {activePage === 'billing' && (
          <Billing invoiceItems={invoiceItems} setInvoiceItems={setInvoiceItems} />
        )}
        {activePage === 'master' && <Master />}
        {activePage === 'history' && <History />}
      </main>
    </div>
  )
}

export default App
