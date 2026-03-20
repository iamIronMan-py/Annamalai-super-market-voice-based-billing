import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import { Search, Calendar, FileText, User, ShoppingCart, ArrowRight, Printer, Trash2, Filter, Package, CreditCard, Sparkles } from 'lucide-react';

export default function History() {
  const [invoices, setInvoices] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [filterDate, setFilterDate] = useState('');

  useEffect(() => {
    loadInvoices();
  }, []);

  const loadInvoices = async () => {
    const data = await db.getInvoices();
    // Sort by most recent first
    setInvoices(data.sort((a, b) => b.id - a.id));
  };

  const deleteInvoice = async (id) => {
    if (window.confirm('Delete this invoice permanentely?')) {
      await db.deleteInvoice(id);
      loadInvoices();
      if (selectedInvoice?.id === id) setSelectedInvoice(null);
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    const term = searchTerm.toLowerCase();
    const customerMatch = inv.customer?.name?.toLowerCase().includes(term) || 
                         inv.customer?.phone?.includes(term);
    const idMatch = inv.id.toString().includes(term);
    const dateMatch = filterDate ? new Date(inv.id).toISOString().split('T')[0] === filterDate : true;
    
    return (customerMatch || idMatch) && dateMatch;
  });

  const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="history-container fade-in">
      <header className="page-header">
        <h1 className="header-title">Invoice History</h1>
        <p className="header-subtitle">Analysis and tracking of past sales</p>
      </header>

      <div className="history-layout">
        {/* Sidebar: Invoice List */}
        <div className="invoice-sidebar card glass shadow-lg">
          <div className="sidebar-search">
            <div className="input-with-icon">
              <Search size={18} className="icon" />
              <input 
                type="text" 
                className="input" 
                placeholder="Search by ID, Name, Phone..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="sidebar-filter">
             <div className="input-with-icon">
                <Calendar size={18} className="icon" />
                <input 
                  type="date" 
                  className="input" 
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                />
             </div>
          </div>

          <div className="invoice-list">
            {filteredInvoices.map(inv => (
              <div 
                key={inv.id} 
                className={`invoice-item ${selectedInvoice?.id === inv.id ? 'active' : ''}`}
                onClick={() => setSelectedInvoice(inv)}
              >
                <div className="inv-icon">
                   <FileText size={20} />
                </div>
                <div className="inv-details">
                  <div className="inv-top">
                    <span className="inv-id">#{inv.id.toString().slice(-4)}</span>
                    <span className="inv-total">₹{inv.total.toFixed(2)}</span>
                  </div>
                  <div className="inv-bottom">
                    <span className="inv-customer">{inv.customer?.name || 'Walk-in Customer'}</span>
                    <span className="inv-date">{formatDate(inv.id).split(',')[0]}</span>
                  </div>
                </div>
                <ArrowRight size={16} className="arrow" />
              </div>
            ))}
            {filteredInvoices.length === 0 && (
              <div className="empty-history">
                <Filter size={40} style={{ opacity: 0.1, marginBottom: '16px' }} />
                <p>No invoices found matching criteria</p>
              </div>
            )}
          </div>
        </div>

        {/* Main: Invoice Details */}
        <div className="invoice-detail-view">
          {selectedInvoice ? (
            <div className="detail-card card glass shadow-lg fade-in">
              <div className="detail-header">
                <div className="status-badge">
                  <Sparkles size={14} /> COMPLETED
                </div>
                <div className="header-actions">
                  <button className="btn btn-ghost" onClick={() => window.print()}>
                    <Printer size={18} /> Print
                  </button>
                  <button className="btn btn-ghost text-danger" onClick={() => deleteInvoice(selectedInvoice.id)}>
                    <Trash2 size={18} /> Delete
                  </button>
                </div>
              </div>

              <div className="detail-content">
                <div className="customer-info-hero">
                   <div className="hero-left">
                      <div className="avatar">
                         <User size={30} />
                      </div>
                      <div className="hero-text">
                         <h3>{selectedInvoice.customer?.name || 'Walk-in Customer'}</h3>
                         <p>{selectedInvoice.customer?.phone || 'No phone provided'}</p>
                      </div>
                   </div>
                   <div className="hero-right">
                      <div className="hero-stat">
                        <span className="label">Invoice Date</span>
                        <span className="value">{formatDate(selectedInvoice.id)}</span>
                      </div>
                      <div className="hero-stat">
                        <span className="label">Total Bill</span>
                        <span className="value high">₹{selectedInvoice.total.toFixed(2)}</span>
                      </div>
                   </div>
                </div>

                <div className="items-table-container">
                  <table className="items-table">
                    <thead>
                      <tr>
                        <th>ITEM DESCRIPTION</th>
                        <th className="t-center">QTY</th>
                        <th className="t-right">PRICE</th>
                        <th className="t-right">TOTAL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedInvoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td>
                            <div className="item-name">{item.product.name}</div>
                          </td>
                          <td className="t-center">
                            <span className="qty-tag">{item.quantity}</span>
                          </td>
                          <td className="t-right">₹{item.product.price.toFixed(2)}</td>
                          <td className="t-right font-bold">₹{(item.product.price * item.quantity).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="payment-summary">
                   <div className="summary-card gold glass">
                      <div className="sum-icon">
                        <CreditCard size={24} />
                      </div>
                      <div className="sum-details">
                         <span className="label">Payment Details</span>
                         <div className="sum-row">
                            <span>Cash Given:</span>
                            <span>₹{selectedInvoice.cashGiven.toFixed(2)}</span>
                         </div>
                         <div className="sum-row">
                            <span>Balance Return:</span>
                            <span>₹{selectedInvoice.balance.toFixed(2)}</span>
                         </div>
                      </div>
                   </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="no-selection card glass shadow-lg">
               <Package size={64} style={{ opacity: 0.1, marginBottom: '24px' }} />
               <h2>Select an invoice</h2>
               <p>Choose an invoice from the list on the left to view full details</p>
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .history-container {
          padding: 32px;
          height: 100%;
          display: flex;
          flex-direction: column;
        }

        .history-layout {
          display: grid;
          grid-template-columns: 380px 1fr;
          gap: 32px;
          flex: 1;
          overflow: hidden;
          margin-top: 24px;
        }

        /* Sidebar Styling */
        .invoice-sidebar {
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .sidebar-search, .sidebar-filter {
          padding: 16px;
        }

        .sidebar-filter {
          padding-top: 0;
          border-bottom: 1px solid var(--border-color);
        }

        .invoice-list {
          flex: 1;
          overflow-y: auto;
          padding: 8px;
        }

        .invoice-item {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 16px;
          border-radius: var(--border-radius-md);
          cursor: pointer;
          transition: var(--transition);
          margin-bottom: 4px;
        }

        .invoice-item:hover {
          background: var(--bg-tertiary);
        }

        .invoice-item.active {
          background: var(--accent-soft);
          border-left: 4px solid var(--accent-primary);
        }

        .inv-icon {
          width: 40px;
          height: 40px;
          background: var(--bg-secondary);
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px;
          color: var(--accent-primary);
        }

        .inv-details { flex: 1; }
        .inv-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
        .inv-id { font-weight: 700; font-size: 0.9rem; color: var(--text-primary); }
        .inv-total { color: var(--success); font-weight: 700; }
        .inv-bottom { display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-tertiary); }
        .inv-customer { font-weight: 500; }

        .invoice-item .arrow { 
          opacity: 0; 
          transform: translateX(-10px); 
          transition: var(--transition);
          color: var(--accent-primary);
        }
        .invoice-item:hover .arrow, .invoice-item.active .arrow { opacity: 1; transform: translateX(0); }

        /* Detail View Styling */
        .invoice-detail-view {
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .detail-card {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow-y: auto;
          padding: 32px;
        }

        .detail-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 32px;
        }

        .header-actions { display: flex; gap: 12px; }

        .customer-info-hero {
          display: flex;
          justify-content: space-between;
          background: var(--bg-secondary);
          padding: 32px;
          border-radius: var(--border-radius-lg);
          margin-bottom: 32px;
        }

        .hero-left { display: flex; align-items: center; gap: 24px; }
        .avatar {
          width: 64px;
          height: 64px;
          background: var(--accent-primary);
          color: white;
          border-radius: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 8px 16px var(--accent-glow);
        }

        .hero-text h3 { margin: 0; font-size: 1.5rem; }
        .hero-text p { margin: 4px 0 0; color: var(--text-tertiary); }

        .hero-right { display: flex; gap: 40px; }
        .hero-stat { display: flex; flex-direction: column; align-items: flex-end; }
        .hero-stat .label { font-size: 0.75rem; color: var(--text-tertiary); text-transform: uppercase; letter-spacing: 1px; }
        .hero-stat .value { font-size: 1.1rem; font-weight: 700; margin-top: 4px; }
        .hero-stat .value.high { color: var(--accent-primary); font-size: 1.5rem; }

        .items-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 40px;
        }

        .items-table th {
          text-align: left;
          padding: 16px;
          font-size: 0.75rem;
          color: var(--text-tertiary);
          text-transform: uppercase;
          border-bottom: 1px solid var(--border-color);
        }

        .items-table td {
          padding: 16px;
          border-bottom: 1px solid var(--border-color);
        }

        .qty-tag {
          background: var(--bg-tertiary);
          padding: 4px 12px;
          border-radius: 6px;
          font-weight: 600;
          font-size: 0.9rem;
        }

        .summary-card {
           display: flex;
           gap: 20px;
           padding: 24px;
           border-radius: var(--border-radius-lg);
           background: linear-gradient(135deg, rgba(99,102,241,0.05) 0%, rgba(139,92,246,0.05) 100%);
           border: 1px solid var(--accent-soft);
        }

        .sum-icon {
          width: 48px;
          height: 48px;
          background: var(--accent-soft);
          color: var(--accent-primary);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .sum-details { flex: 1; }
        .sum-details .label { display: block; font-weight: 700; margin-bottom: 12px; color: var(--text-primary); }
        .sum-row { display: flex; justify-content: space-between; margin-bottom: 4px; color: var(--text-secondary); font-size: 0.95rem; }

        .no-selection {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: var(--text-tertiary);
          text-align: center;
          padding: 40px;
        }

        .empty-history {
          padding: 60px 20px;
          text-align: center;
          color: var(--text-tertiary);
        }

        .t-center { text-align: center; }
        .t-right { text-align: right; }
        .font-bold { font-weight: 700; }
        .text-danger { color: var(--danger); }
      `}</style>
    </div>
  );
}
