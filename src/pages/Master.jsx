import { useState, useEffect } from 'react';
import { db } from '../services/db';

export default function Master() {
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    barcode: '',
    sgst: '',
    cgst: ''
  });

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    const data = await db.getProducts();
    setProducts(data);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.price) return;
    
    await db.addProduct({
      name: formData.name,
      price: parseFloat(formData.price) || 0,
      barcode: formData.barcode,
      sgst: parseFloat(formData.sgst) || 0,
      cgst: parseFloat(formData.cgst) || 0
    });
    
    setFormData({ name: '', price: '', barcode: '', sgst: '', cgst: '' });
    loadProducts();
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this product?')) {
      await db.deleteProduct(id);
      loadProducts();
    }
  };

  return (
    <div style={{ padding: '2rem' }}>
      <header style={{ marginBottom: '2rem' }}>
        <h2 className="header-title">Product Master</h2>
        <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0' }}>Manage store inventory, prices, and taxes</p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) 2fr', gap: '2rem', alignItems: 'start' }}>
        {/* Add Product Form */}
        <div className="card">
          <h3 style={{ marginTop: 0, marginBottom: '1.5rem', color: 'var(--text-primary)' }}>Add New Product</h3>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label>Product Name</label>
              <input className="input" name="name" value={formData.name} onChange={handleChange} placeholder="e.g. White Gram 1kg" required />
            </div>
            <div>
              <label>Price (₹)</label>
              <input className="input" type="number" step="0.01" name="price" value={formData.price} onChange={handleChange} placeholder="0.00" required />
            </div>
            <div>
              <label>Barcode / QR Code</label>
              <input className="input" name="barcode" value={formData.barcode} onChange={handleChange} placeholder="Scan or type barcode" />
            </div>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <div style={{ flex: 1 }}>
                <label>SGST (%)</label>
                <input className="input" type="number" step="0.1" name="sgst" value={formData.sgst} onChange={handleChange} placeholder="0" />
              </div>
              <div style={{ flex: 1 }}>
                <label>CGST (%)</label>
                <input className="input" type="number" step="0.1" name="cgst" value={formData.cgst} onChange={handleChange} placeholder="0" />
              </div>
            </div>
            <button type="submit" className="btn-primary" style={{ marginTop: '0.5rem' }}>Save Product</button>
          </form>
        </div>

        {/* Product List */}
        <div className="card" style={{ overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0, marginBottom: '1.5rem', color: 'var(--text-primary)' }}>Product List</h3>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Name</th>
                <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Barcode</th>
                <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Price</th>
                <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>SGST</th>
                <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>CGST</th>
                <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-tertiary)' }}>No products found</td>
                </tr>
              ) : (
                products.map(product => (
                  <tr key={product.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '0.75rem' }}>{product.name}</td>
                    <td style={{ padding: '0.75rem', color: 'var(--text-tertiary)' }}>{product.barcode || '-'}</td>
                    <td style={{ padding: '0.75rem' }}>₹{product.price.toFixed(2)}</td>
                    <td style={{ padding: '0.75rem' }}>{product.sgst}%</td>
                    <td style={{ padding: '0.75rem' }}>{product.cgst}%</td>
                    <td style={{ padding: '0.75rem' }}>
                      <button onClick={() => handleDelete(product.id)} className="btn-danger" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>Delete</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
