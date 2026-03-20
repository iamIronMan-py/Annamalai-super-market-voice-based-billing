export default function Sidebar({ activePage, setActivePage }) {
  const NavItem = ({ id, label }) => {
    const isActive = activePage === id;
    return (
      <button
        onClick={() => setActivePage(id)}
        style={{
          width: '100%',
          padding: '1rem',
          textAlign: 'left',
          border: 'none',
          background: isActive ? '#6366f1' : 'transparent',
          color: isActive ? '#fff' : '#4b5563',
          cursor: 'pointer',
          fontWeight: 600,
          marginBottom: '0.5rem',
          borderRadius: '4px'
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <aside style={{ width: '250px', borderRight: '1px solid #ddd', padding: '1rem', background: '#fff' }}>
      <div style={{ padding: '1rem 0', marginBottom: '1rem', borderBottom: '1px solid #eee' }}>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>Annamalai Billing</h1>
      </div>
      <nav>
        <NavItem id="billing" label="Billing" />
        <NavItem id="master" label="Product Master" />
        <NavItem id="history" label="Invoice History" />
      </nav>
    </aside>
  );
}
