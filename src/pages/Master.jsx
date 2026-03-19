import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';

const emptyForm = { name: '', price: '', barcode: '', sgst: '', cgst: '' };

export default function Master() {
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null); // null = adding new, id = editing
  const [searchFilter, setSearchFilter] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState(null); // 'search' or 'name'
  const recognitionRef = useRef(null);
  const listeningTargetRef = useRef(null);

  // Unified voice result handler to avoid stale closures
  const onVoiceResult = (text) => {
    const target = listeningTargetRef.current;
    if (target === 'search') {
      setSearchFilter(text);
    } else if (target === 'name') {
      setFormData(prev => ({ ...prev, name: text }));
    }
  };
  const onVoiceResultRef = useRef(onVoiceResult);
  onVoiceResultRef.current = onVoiceResult;

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SR();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'ta-IN';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => {
        setIsListening(false);
        setListeningTarget(null);
      };
      recognition.onerror = () => {
        setIsListening(false);
        setListeningTarget(null);
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        onVoiceResultRef.current?.(transcript);
      };
      recognitionRef.current = recognition;
    }
  }, []);

  const toggleVoice = (target) => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      listeningTargetRef.current = target;
      setListeningTarget(target);
      recognitionRef.current?.start();
    }
  };

  useEffect(() => { loadProducts(); }, []);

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

    if (editingId) {
      await db.updateProduct(editingId, {
        name: formData.name,
        price: parseFloat(formData.price) || 0,
        barcode: formData.barcode,
        sgst: parseFloat(formData.sgst) || 0,
        cgst: parseFloat(formData.cgst) || 0,
      });
      setEditingId(null);
    } else {
      await db.addProduct({
        name: formData.name,
        price: parseFloat(formData.price) || 0,
        barcode: formData.barcode,
        sgst: parseFloat(formData.sgst) || 0,
        cgst: parseFloat(formData.cgst) || 0,
      });
    }

    setFormData(emptyForm);
    loadProducts();
  };

  const handleEdit = (product) => {
    setEditingId(product.id);
    setFormData({
      name: product.name,
      price: String(product.price),
      barcode: product.barcode || '',
      sgst: String(product.sgst || ''),
      cgst: String(product.cgst || ''),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData(emptyForm);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      await db.deleteProduct(id);
      if (editingId === id) {
        setEditingId(null);
        setFormData(emptyForm);
      }
      loadProducts();
    }
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
    (p.barcode && p.barcode.includes(searchFilter))
  );

  return (
    <div style={{ padding: '2rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{ marginBottom: '2rem', flexShrink: 0 }}>
        <h2 className="header-title">Product Master</h2>
        <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0' }}>Manage store inventory, prices, and taxes</p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 380px) 1fr', gap: '2rem', alignItems: 'start', flex: 1, overflow: 'hidden' }}>

        {/* ── Add / Edit Form (fixed, not scrolling) ── */}
        <div className="card" style={{ flexShrink: 0 }}>
          <h3 style={{ marginTop: 0, marginBottom: '1.5rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {editingId ? '✏️ Edit Product' : '➕ Add New Product'}
          </h3>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label>Product Name (English / தமிழ்)</label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  className="input"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. White Gram 1kg"
                  required
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  onClick={() => toggleVoice('name')}
                  style={{
                    padding: '0.6rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: listeningTarget === 'name' ? 'var(--accent-red)' : 'var(--bg-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s'
                  }}
                  title="Voice Input"
                >
                  {listeningTarget === 'name' ? '🛑' : '🎙️'}
                </button>
              </div>
            </div>
            <div>
              <label>Price (₹)</label>
              <input
                className="input"
                type="number"
                step="0.01"
                name="price"
                value={formData.price}
                onChange={handleChange}
                placeholder="0.00"
                required
              />
            </div>
            <div>
              <label>Barcode / QR Code</label>
              <input
                className="input"
                name="barcode"
                value={formData.barcode}
                onChange={handleChange}
                placeholder="Scan or type barcode"
              />
            </div>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <div style={{ flex: 1 }}>
                <label>SGST (%)</label>
                <input
                  className="input"
                  type="number"
                  step="0.1"
                  name="sgst"
                  value={formData.sgst}
                  onChange={handleChange}
                  placeholder="0"
                />
              </div>
              <div style={{ flex: 1 }}>
                <label>CGST (%)</label>
                <input
                  className="input"
                  type="number"
                  step="0.1"
                  name="cgst"
                  value={formData.cgst}
                  onChange={handleChange}
                  placeholder="0"
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button type="submit" className="btn-primary" style={{ flex: 1 }}>
                {editingId ? '✔ Update Product' : '💾 Save Product'}
              </button>
              {editingId && (
                <button type="button" onClick={handleCancelEdit} className="btn-secondary">
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* ── Product List (scrollable independently) ── */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', maxHeight: 'calc(100vh - 200px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexShrink: 0 }}>
            <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>Product List ({products.length})</h3>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input
                className="input"
                style={{ width: '200px', margin: 0 }}
                placeholder="🔍 Search..."
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
              />
              <button
                type="button"
                onClick={() => toggleVoice('search')}
                style={{
                  padding: '0.5rem',
                  borderRadius: '6px',
                  border: '1px solid var(--border-color)',
                  background: listeningTarget === 'search' ? 'var(--accent-red)' : 'var(--bg-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s'
                }}
                title="Voice Search"
              >
                {listeningTarget === 'search' ? '🛑' : '🎙️'}
              </button>
            </div>
          </div>

          <div style={{ overflowY: 'auto', flex: 1 }}>
            <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-secondary)', zIndex: 1 }}>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Name</th>
                  <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Price</th>
                  <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>SGST</th>
                  <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>CGST</th>
                  <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Barcode</th>
                  <th style={{ padding: '0.75rem', color: 'var(--text-secondary)', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                      {searchFilter ? 'No products match your search' : 'No products added yet'}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map(product => (
                    <tr
                      key={product.id}
                      style={{
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                        background: editingId === product.id ? 'rgba(99,102,241,0.1)' : 'transparent',
                        transition: 'background 0.2s'
                      }}
                    >
                      <td style={{ padding: '0.75rem', fontWeight: 500 }}>{product.name}</td>
                      <td style={{ padding: '0.75rem' }}>₹{product.price.toFixed(2)}</td>
                      <td style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>{product.sgst || 0}%</td>
                      <td style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>{product.cgst || 0}%</td>
                      <td style={{ padding: '0.75rem', color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>{product.barcode || '—'}</td>
                      <td style={{ padding: '0.75rem', textAlign: 'center', display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                        <button
                          onClick={() => handleEdit(product)}
                          style={{
                            background: 'rgba(99,102,241,0.2)', color: '#818cf8',
                            border: '1px solid rgba(99,102,241,0.3)', borderRadius: '4px',
                            padding: '0.3rem 0.65rem', cursor: 'pointer', fontSize: '0.8rem',
                            fontWeight: 600
                          }}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          onClick={() => handleDelete(product.id)}
                          className="btn-danger"
                          style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
                        >
                          🗑️ Del
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
