import { Calculator, PackagePlus, Clock, Store, Sun, Moon } from 'lucide-react'

export default function Sidebar({ activePage, setActivePage, darkMode, toggleTheme }) {
  const NavItem = ({ id, icon: Icon, label }) => {
    const isActive = activePage === id;
    return (
      <button
        className={`nav-item ${isActive ? 'active' : ''}`}
        onClick={() => setActivePage(id)}
      >
        <Icon size={20} />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <aside className="sidebar glass">
      <div className="sidebar-brand">
        <div className="brand-icon">
          <Store size={22} />
        </div>
        <div className="brand-info">
          <h1>ANNAMALAI</h1>
          <p>SUPER MARKET</p>
        </div>
      </div>

      <nav className="sidebar-nav">
        <NavItem id="billing" icon={Calculator} label="Billing Dashboard" />
        <NavItem id="master" icon={PackagePlus} label="Product Master" />
        <NavItem id="history" icon={Clock} label="Invoice History" />
      </nav>

      <div className="sidebar-footer">
        <button className="theme-toggle" onClick={toggleTheme}>
          {darkMode ? <Sun size={20} /> : <Moon size={20} />}
          <span>{darkMode ? 'Light' : 'Dark'} Mode</span>
        </button>
      </div>

      <style jsx>{`
        .sidebar {
          width: 280px;
          height: 100vh;
          display: flex;
          flex-direction: column;
          padding: 32px 20px;
          border-right: 1px solid var(--border-color);
          background: var(--bg-secondary);
        }

        .sidebar-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 48px;
          padding: 0 12px;
        }

        .brand-icon {
          width: 42px;
          height: 42px;
          background: var(--accent-primary);
          border-radius: var(--border-radius-md);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          box-shadow: 0 4px 12px var(--accent-glow);
        }

        .brand-info h1 {
          font-size: 1.1rem;
          font-weight: 700;
          letter-spacing: 0.5px;
          margin: 0;
          color: var(--text-primary);
        }

        .brand-info p {
          font-size: 0.75rem;
          color: var(--text-secondary);
          text-transform: uppercase;
          letter-spacing: 1px;
          margin: 0;
        }

        .sidebar-nav {
          display: flex;
          flex-direction: column;
          gap: 8px;
          flex: 1;
        }

        .nav-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 14px 16px;
          border-radius: var(--border-radius-md);
          border: none;
          background: transparent;
          color: var(--text-secondary);
          font-family: var(--font-family);
          font-size: 0.95rem;
          font-weight: 500;
          cursor: pointer;
          transition: var(--transition);
          width: 100%;
          text-align: left;
        }

        .nav-item:hover {
          color: var(--text-primary);
          background: var(--accent-soft);
        }

        .nav-item.active {
          color: white;
          background: var(--accent-primary);
          box-shadow: 0 4px 12px var(--accent-glow);
        }

        .sidebar-footer {
          margin-top: auto;
          padding-top: 24px;
          border-top: 1px solid var(--border-color);
        }

        .theme-toggle {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 12px 16px;
          border-radius: var(--border-radius-md);
          border: 1px solid var(--border-color);
          background: var(--bg-tertiary);
          color: var(--text-secondary);
          cursor: pointer;
          font-family: var(--font-family);
          font-size: 0.9rem;
          transition: var(--transition);
        }

        .theme-toggle:hover {
          background: var(--accent-soft);
          border-color: var(--accent-primary);
          color: var(--text-primary);
        }
      `}</style>
    </aside>
  )
}
