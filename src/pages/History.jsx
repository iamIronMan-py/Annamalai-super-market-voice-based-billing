import { useState, useEffect } from 'react';
import { db } from '../services/db';

export default function History() {
  const [invoices, setInvoices] = useState([]);

  useEffect(() => {
    loadInvoices();
  }, []);

  const loadInvoices = async () => {
    const data = await db.getInvoices();
    // Sort descending by timestamp
    data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    setInvoices(data);
  };

  const handlePrint = (invoice) => {
    // A more complete app might reload the billing page with this invoice,
    // but here we just alert or print a simple text block.
    // Assuming simple JSON print for now or we could re-render Invoice UI.
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <body style="font-family: sans-serif; padding: 2rem;">
          <h1>ANNAMALAI SUPER MARKET - DUP. INVOICE</h1>
          <p><strong>Invoice ID:</strong> ${invoice.id}</p>
          <p><strong>Date:</strong> ${new Date(invoice.timestamp).toLocaleString()}</p>
          <hr/>
          <table style="width: 100%; text-align: left;">
            <tr><th>Item</th><th>Qty</th><th>Total</th></tr>
            ${invoice.items.map(item => {
              const base = item.product.price * item.quantity;
              const taxRate = item.product.sgst + item.product.cgst;
              const total = base + (base * (taxRate / 100));
              return "<tr><td>" + item.product.name + "</td><td>" + item.quantity + "</td><td>₹" + total.toFixed(2) + "</td></tr>";
            }).join('')}
          </table>
          <hr/>
          <h3>Grand Total: ₹${invoice.grandTotal.toFixed(2)}</h3>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div style={{ padding: '2rem' }}>
      <header style={{ marginBottom: '2rem' }}>
        <h2 className="header-title">Invoice History</h2>
        <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0' }}>View and reprint past transactions</p>
      </header>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
              <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Invoice ID</th>
              <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Date & Time</th>
              <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Items</th>
              <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Grand Total</th>
              <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-tertiary)' }}>No invoice records found</td>
              </tr>
            ) : (
              invoices.map(invoice => (
                <tr key={invoice.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <td style={{ padding: '0.75rem' }}>{invoice.id}</td>
                  <td style={{ padding: '0.75rem', color: 'var(--text-tertiary)' }}>{new Date(invoice.timestamp).toLocaleString()}</td>
                  <td style={{ padding: '0.75rem' }}>{invoice.items.length}</td>
                  <td style={{ padding: '0.75rem', fontWeight: 'bold' }}>₹{invoice.grandTotal.toFixed(2)}</td>
                  <td style={{ padding: '0.75rem' }}>
                    <button onClick={() => handlePrint(invoice)} className="btn-primary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>Reprint</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
