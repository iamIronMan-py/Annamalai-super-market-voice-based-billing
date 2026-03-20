import { useState, useEffect } from 'react';
import { db } from '../services/db';

export default function History() {
  const [invoices, setInvoices] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  useEffect(() => { loadInvoices(); }, []);

  const loadInvoices = async () => {
    const data = await db.getInvoices();
    setInvoices(data.sort((a, b) => b.id - a.id));
  };

  const deleteInvoice = async (id) => {
    if (window.confirm('Delete invoice?')) {
      await db.deleteInvoice(id);
      loadInvoices();
      if (selectedInvoice?.id === id) setSelectedInvoice(null);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2>Invoice History</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '30px' }}>
        <section style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', overflowY: 'auto', maxHeight: '500px' }}>
          <h3>All Invoices</h3>
          {invoices.map(inv => (
            <div 
              key={inv.id} 
              onClick={() => setSelectedInvoice(inv)}
              style={{
                padding: '1rem', borderBottom: '1px solid #eee', cursor: 'pointer',
                background: selectedInvoice?.id === inv.id ? '#6366f1' : 'transparent',
                color: selectedInvoice?.id === inv.id ? '#fff' : '#000',
                borderRadius: '4px'
              }}
            >
              <strong>{inv.id}</strong><br />
              <small>{new Date(inv.id.replace('INV-', '')).toLocaleDateString()}</small><br />
              <strong>₹{inv.total.toFixed(2)}</strong>
            </div>
          ))}
          {invoices.length === 0 && <p>No invoices yet</p>}
        </section>

        <section style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          {selectedInvoice ? (
            <div>
              <h3>Invoice Detail: {selectedInvoice.id}</h3>
              <p>Customer: {selectedInvoice.customer?.name || '---'}</p>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '1rem' }}>
                <thead><tr style={{ textAlign: 'left', borderBottom: '1px solid #eee' }}><th style={{ padding: '10px' }}>Item</th><th style={{ padding: '10px' }}>Qty</th><th style={{ padding: '10px' }}>Rate</th><th style={{ padding: '10px' }}>Total</th></tr></thead>
                <tbody>
                  {selectedInvoice.items.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #eee' }}><td style={{ padding: '10px' }}>{item.product.name}</td><td style={{ padding: '10px' }}>{item.quantity}</td><td style={{ padding: '10px' }}>₹{item.product.price}</td><td style={{ padding: '10px' }}>₹{(item.product.price*item.quantity).toFixed(2)}</td></tr>
                  ))}
                </tbody>
              </table>
              <div style={{ textAlign: 'right', fontWeight: 700, fontSize: '1.5rem', marginBottom: '1.5rem' }}>Total: ₹{selectedInvoice.total.toFixed(2)}</div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button onClick={() => window.print()} style={{ padding: '0.65rem 1rem', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '4px' }}>Print Again</button>
                <button onClick={() => deleteInvoice(selectedInvoice.id)} style={{ padding: '0.65rem 1rem', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px' }}>Delete</button>
              </div>
            </div>
          ) : (
            <p>Select an invoice from the list</p>
          )}
        </section>
      </div>
    </div>
  );
}
