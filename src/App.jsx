import { useState, useEffect } from 'react'
import Sidebar from './components/Sidebar'
import Billing from './pages/Billing'
import Master from './pages/Master'
import History from './pages/History'
import './index.css'

function App() {
  const [activePage, setActivePage] = useState('billing')
  const [invoiceItems, setInvoiceItems] = useState([])

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar activePage={activePage} setActivePage={setActivePage} />
      <main style={{ flex: 1, padding: '20px', overflowY: 'auto', background: '#f5f5f5', color: '#333' }}>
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
