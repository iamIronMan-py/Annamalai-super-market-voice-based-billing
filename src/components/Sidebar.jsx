import { Calculator, PackagePlus, Store } from 'lucide-react'

export default function Sidebar({ activePage, setActivePage }) {
  const navItemStyle = (isActive) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.75rem 1rem',
    borderRadius: 'var(--border-radius-md)',
    textDecoration: 'none',
    color: isActive ? 'white' : 'var(--text-secondary)',
    backgroundColor: isActive ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
    fontWeight: isActive ? 500 : 400,
    transition: 'all 0.2s ease',
    cursor: 'pointer',
    border: 'none',
    textAlign: 'left',
    width: '100%'
  });

  return (
    <aside style={{
      width: '260px',
      backgroundColor: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border-color)',
      padding: '1.5rem',
      display: 'flex',
      flexDirection: 'column'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2.5rem' }}>
        <div style={{
          width: '40px',
          height: '40px',
          borderRadius: 'var(--border-radius-md)',
          background: 'var(--accent-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white'
        }}>
          <Store size={24} />
        </div>
        <div>
          <h1 style={{ fontSize: '1.1rem', margin: 0, fontWeight: 600 }}>ANNAMALAI MALIGAI</h1>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0 }}>Super Market</p>
        </div>
      </div>

      <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <button
          onClick={() => setActivePage('billing')}
          style={navItemStyle(activePage === 'billing')}
        >
          <Calculator size={20} color={activePage === 'billing' ? 'var(--accent-primary)' : 'currentColor'} />
          Billing Dashboard
        </button>

        <button
          onClick={() => setActivePage('master')}
          style={navItemStyle(activePage === 'master')}
        >
          <PackagePlus size={20} color={activePage === 'master' ? 'var(--accent-primary)' : 'currentColor'} />
          Product Master
        </button>

        <button
          onClick={() => setActivePage('history')}
          style={navItemStyle(activePage === 'history')}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={activePage === 'history' ? 'var(--accent-primary)' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="12 8 12 12 14 14"></polyline>
            <circle cx="12" cy="12" r="10"></circle>
          </svg>
          Invoice History
        </button>
      </nav>
    </aside>
  )
}
