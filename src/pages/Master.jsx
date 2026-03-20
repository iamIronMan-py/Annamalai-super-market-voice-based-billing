import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import * as XLSX from 'xlsx';

export default function Master() {
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState({ name: '', price: '', barcode: '' });
  const [editingId, setEditingId] = useState(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    loadProducts();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const recognition = new SR();
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        setFormData(prev => ({ ...prev, name: text }));
      };
      recognitionRef.current = recognition;
    }
  }, []);

  const loadProducts = async () => {
    const data = await db.getProducts();
    setProducts(data);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.price) return;
    if (editingId) {
      await db.updateProduct(editingId, { ...formData, price: parseFloat(formData.price) || 0 });
      setEditingId(null);
    } else {
      await db.addProduct({ ...formData, price: parseFloat(formData.price) || 0 });
    }
    setFormData({ name: '', price: '', barcode: '' });
    loadProducts();
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete product?')) {
      await db.deleteProduct(id);
      loadProducts();
    }
  };

  const handleImportExcel = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
      for (const row of data) {
         if (row.length < 2) continue;
         await db.addProduct({ name: String(row[0]), price: parseFloat(row[1]) || 0, barcode: '' });
      }
      alert('Imported!');
      loadProducts();
    };
    reader.readAsBinaryString(file);
  };

  const filtered = products.filter(p => p.name.toLowerCase().includes(searchFilter.toLowerCase()));

  return (
    <div style={{ padding: '20px' }}>
      <header style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Product Master</h2>
        <div>
          <input type="file" onChange={handleImportExcel} style={{ fontSize: '0.8rem' }} />
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '400px 1fr', gap: '30px' }}>
        <section style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          <h3>{editingId ? 'Edit Product' : 'Add New Product'}</h3>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <div>
              <label>Name</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input style={{ flex: 1, padding: '0.6rem' }} value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} />
                <button type="button" onClick={() => recognitionRef.current?.start()} style={{ background: isListening ? '#ef4444' : '#eee', padding: '0.6rem', border: 'none' }}>🎤</button>
              </div>
            </div>
            <div>
              <label>Price</label>
              <input style={{ width: '100%', padding: '0.6rem' }} type="number" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} />
            </div>
            <div>
              <label>Barcode</label>
              <input style={{ width: '100%', padding: '0.6rem' }} value={formData.barcode} onChange={(e) => setFormData({...formData, barcode: e.target.value})} />
            </div>
            <button type="submit" style={{ padding: '1rem', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 600 }}>Save Product</button>
            {editingId && <button onClick={() => {setEditingId(null); setFormData({name:'',price:'',barcode:''})}} type="button" style={{ padding: '0.75rem', background: '#eee', border: 'none' }}>Cancel Edit</button>}
          </form>
        </section>

        <section style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          <div style={{ marginBottom: '1rem' }}>
            <input placeholder="Search..." value={searchFilter} onChange={e => setSearchFilter(e.target.value)} style={{ width: '100%', padding: '0.6rem', borderRadius: '4px', border: '1px solid #ddd' }} />
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '2px solid #eee' }}>
                <th style={{ padding: '10px' }}>Product</th>
                <th style={{ padding: '10px' }}>Price</th>
                <th style={{ padding: '10px' }}>Barcode</th>
                <th style={{ padding: '10px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id} style={{ borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: '10px' }}>{p.name}</td>
                  <td style={{ padding: '10px' }}>₹{p.price}</td>
                  <td style={{ padding: '10px', color: '#666' }}>{p.barcode || '---'}</td>
                  <td style={{ padding: '10px' }}>
                    <button onClick={() => {setEditingId(p.id); setFormData({name:p.name, price:String(p.price), barcode:p.barcode||''});}} style={{ marginRight: '8px', color: '#6366f1', border: 'none', background: 'none' }}>Edit</button>
                    <button onClick={() => handleDelete(p.id)} style={{ color: '#ef4444', border: 'none', background: 'none' }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
