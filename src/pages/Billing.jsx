import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';

// ─── Parser ───────────────────────────────────────────────────────────────────
function parseInput(text) {
  const tamilNumbers = {
    'ஒரு': 1, 'ஒன்னு': 1, 'ரெண்டு': 2, 'இரண்டு': 2,
    'மூன்று': 3, 'மூணு': 3, 'நான்கு': 4, 'நாலு': 4,
    'ஐந்து': 5, 'ஐஞ்சு': 5
  };
  const fractionWords = {
    'அரை': 0.5, 'ஹாஃப்': 0.5, 'half': 0.5,
    'கால்': 0.25, 'quarter': 0.25,
    'முக்கால்': 0.75
  };
  const unitMap = {
    // Tamil
    'கிலோ': 'kg', 'கிலோஸ்': 'kg',
    'கிராம்': 'g', 'கிராம்ஸ்': 'g',
    'லிட்டர்': 'liter', 'எம்எல்': 'ml',
    // English
    'kg': 'kg', 'kgs': 'kg', 'kilo': 'kg', 'kilogram': 'kg', 'kilograms': 'kg',
    'g': 'g', 'gram': 'g', 'grams': 'g',
    'liter': 'liter', 'litre': 'liter', 'liters': 'liter', 'litres': 'liter', 'l': 'liter',
    'ml': 'ml', 'milliliter': 'ml', 'millilitre': 'ml',
    'pcs': 'pcs', 'piece': 'pcs', 'pieces': 'pcs', 'nos': 'pcs', 'number': 'pcs',
    'packet': 'pkt', 'pack': 'pkt', 'pkt': 'pkt',
  };

  let quantity = null;  // null means "not specified"
  let unit = 'kg';
  let normalizedText = text
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 1. Slash fraction: 1/2
  const slashMatch = normalizedText.match(/(\d+)\/(\d+)/);
  if (slashMatch) {
    quantity = parseFloat(slashMatch[1]) / parseFloat(slashMatch[2]);
    normalizedText = normalizedText.replace(slashMatch[0], '').trim();
  } else {
    // 2. Decimal / integer
    const digitMatch = normalizedText.match(/(\d+(\.\d+)?)/);
    if (digitMatch) {
      quantity = parseFloat(digitMatch[1]);
      normalizedText = normalizedText.replace(digitMatch[0], '').trim();
    } else {
      // 3. Tamil word numbers
      for (const [word, val] of Object.entries(tamilNumbers)) {
        if (normalizedText.includes(word)) {
          quantity = val;
          normalizedText = normalizedText.replace(word, '').trim();
          break;
        }
      }
      // 4. Fraction words
      for (const [word, val] of Object.entries(fractionWords)) {
        if (normalizedText.includes(word)) {
          quantity = (quantity || 1) * val;
          normalizedText = normalizedText.replace(word, '').trim();
          break;
        }
      }
    }
  }

  // 2. Extract Unit (word-by-word so we don't mangle product names)
  const words = normalizedText.split(/\s+/);
  const cleanedWords = [];
  let unitFound = false;

  for (const word of words) {
    if (!unitFound && unitMap[word]) {
      unit = unitMap[word];
      unitFound = true;
    } else {
      cleanedWords.push(word);
    }
  }

  // If quantity was never found, default based on unit
  if (quantity === null) {
    quantity = 1;
  }

  const product = cleanedWords.join(' ').trim();
  return { quantity, unit, product };
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Billing({ invoiceItems, setInvoiceItems }) {
  const [masterProducts, setMasterProducts] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState('ta-IN'); // Tamil or English
  const [transcript, setTranscript] = useState('');

  // Typing search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSuggestions, setSearchSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [manualQty, setManualQty] = useState(1);
  const searchRef = useRef(null);

  // Payment
  const [cashGiven, setCashGiven] = useState('');

  // Quick-add product modal
  const [showModal, setShowModal] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', price: '', sgst: '', cgst: '' });

  // Inline quantity editing
  const [editingQty, setEditingQty] = useState(null); // item.id
  const [editingQtyVal, setEditingQtyVal] = useState('');

  const recognitionRef = useRef(null);
  const masterProductsRef = useRef([]);
  const processVoiceRef = useRef(null);

  useEffect(() => {
    loadProducts();

    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SR();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        setTranscript(text);
        processVoiceRef.current?.(text);
      };
      recognitionRef.current = recognition;
    }
  }, []);

  // Update recognition language when voiceLang changes
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = voiceLang;
    }
  }, [voiceLang]);

  const loadProducts = async () => {
    const data = await db.getProducts();
    const sorted = data.sort((a, b) => b.name.length - a.name.length);
    masterProductsRef.current = sorted;
    setMasterProducts(sorted);
    return sorted;
  };

  // Live typing search suggestions
  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (val.trim().length === 0) {
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    const q = val.toLowerCase();
    const suggestions = masterProducts.filter(p =>
      p.name.toLowerCase().includes(q) || (p.barcode && p.barcode.includes(q))
    ).slice(0, 8);
    setSearchSuggestions(suggestions);
    setShowSuggestions(true);
  };

  const selectSuggestion = (product) => {
    addItemToInvoice(product, parseFloat(manualQty) || 1);
    setSearchQuery('');
    setSearchSuggestions([]);
    setShowSuggestions(false);
    setManualQty(1);
    searchRef.current?.focus();
  };

  const processVoiceCommand = (text) => {
    const { quantity, unit, product: searchName } = parseInput(text);

    // Scale g/ml to kg/liter
    let finalQty = quantity;
    if (unit === 'g' || unit === 'ml') finalQty = quantity / 1000;

    const query = searchName.toLowerCase().trim();
    if (!query) return;

    const products = masterProductsRef.current;
    const matched = products.find(p => {
      const n = p.name.toLowerCase().trim();
      return n === query || n.includes(query) || query.includes(n);
    });

    if (matched) {
      addItemToInvoice(matched, finalQty);
    } else {
      setNewProduct({ name: searchName || text, price: '', sgst: '', cgst: '' });
      setShowModal(true);
    }
  };
  processVoiceRef.current = processVoiceCommand;

  const toggleListen = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setTranscript('');
      recognitionRef.current?.start();
    }
  };

  const addItemToInvoice = (product, quantity) => {
    setInvoiceItems(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: Math.round((item.quantity + quantity) * 1000) / 1000 }
            : item
        );
      }
      return [...prev, { product, quantity, id: Date.now().toString() }];
    });
  };

  const handleManualAdd = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    const { quantity, unit, product: searchName } = parseInput(searchQuery);
    let finalQty = quantity;
    if (unit === 'g' || unit === 'ml') finalQty = quantity / 1000;

    const query = searchName.toLowerCase();
    const matched = masterProducts.find(p =>
      p.name.toLowerCase() === query ||
      p.barcode === searchQuery ||
      p.name.toLowerCase().includes(query) ||
      query.includes(p.name.toLowerCase())
    );

    if (matched) {
      addItemToInvoice(matched, finalQty * (parseFloat(manualQty) || 1));
      setSearchQuery('');
      setManualQty(1);
      setShowSuggestions(false);
    } else {
      setNewProduct({ name: searchName || searchQuery, price: '', sgst: '', cgst: '' });
      setShowModal(true);
    }
  };

  const removeItem = (id) => setInvoiceItems(prev => prev.filter(item => item.id !== id));

  // Inline quantity edit
  const startEditQty = (item) => {
    setEditingQty(item.id);
    setEditingQtyVal(String(item.quantity));
  };
  const commitEditQty = (id) => {
    const val = parseFloat(editingQtyVal);
    if (!isNaN(val) && val > 0) {
      setInvoiceItems(prev =>
        prev.map(item => item.id === id ? { ...item, quantity: val } : item)
      );
    }
    setEditingQty(null);
    setEditingQtyVal('');
  };

  const handleAddNewProductSubmit = async (e) => {
    e.preventDefault();
    if (!newProduct.name || !newProduct.price) return;

    const saved = await db.addProduct({
      name: newProduct.name,
      price: parseFloat(newProduct.price) || 0,
      barcode: '',
      sgst: parseFloat(newProduct.sgst) || 0,
      cgst: parseFloat(newProduct.cgst) || 0,
    });
    const freshProducts = await loadProducts();
    // find the saved product in fresh list
    const productToAdd = freshProducts.find(p => p.id === saved.id) || saved;
    addItemToInvoice(productToAdd, 1);
    setShowModal(false);
    setSearchQuery('');
  };

  // Calculations
  const grandTotal = invoiceItems.reduce((sum, item) => {
    const base = item.product.price * item.quantity;
    return sum + base + base * ((item.product.sgst + item.product.cgst) / 100);
  }, 0);
  const cashGivenAmount = parseFloat(cashGiven) || 0;
  const balance = cashGivenAmount - grandTotal;

  const handleCheckout = async () => {
    if (invoiceItems.length === 0) return;
    await db.saveInvoice({ items: invoiceItems, grandTotal, cashGiven: cashGivenAmount, balance });
    window.print();
    setInvoiceItems([]);
    setCashGiven('');
  };

  return (
    <div style={{ padding: '2rem', position: 'relative' }}>
      {/* Header */}
      <header className="no-print" style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 className="header-title">Billing Dashboard</h2>
          <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0' }}>Voice-enabled smart billing system</p>
        </div>
        <button onClick={handleCheckout} className="btn-primary">Checkout &amp; Print</button>
      </header>

      {/* ── Voice Input ────────────────────────────────────────────────── */}
      <div className="card no-print" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', background: isListening ? 'rgba(99,102,241,0.1)' : 'var(--bg-secondary)', border: isListening ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)' }}>
        {/* Language Toggle */}
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={() => setVoiceLang('ta-IN')}
            className={voiceLang === 'ta-IN' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
          >
            தமிழ்
          </button>
          <button
            onClick={() => setVoiceLang('en-IN')}
            className={voiceLang === 'en-IN' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
          >
            English
          </button>
        </div>
        <button
          onClick={toggleListen}
          className={isListening ? 'btn-danger' : 'btn-primary'}
          style={{ minWidth: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
        >
          {isListening ? '🔴 Listening...' : '🎙️ Voice Input'}
        </button>
        <div style={{ flex: 1, color: 'var(--text-secondary)', fontStyle: 'italic', minWidth: '200px' }}>
          {transcript
            ? `"${transcript}"`
            : voiceLang === 'ta-IN'
              ? "சொல்லுங்கள்: '1 கிலோ வெள்ளை உளுந்து'"
              : "Say: '2 kg rice' or '500 grams sugar'"
          }
        </div>
      </div>

      {/* ── Typing Search ──────────────────────────────────────────────── */}
      <div className="card no-print" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ marginTop: 0, marginBottom: '1rem', color: 'var(--text-primary)', fontSize: '1.1rem' }}>Manual / Typing Entry</h3>
        <form onSubmit={handleManualAdd} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: 2, minWidth: '200px', position: 'relative' }}>
            <label>Product Name / Barcode / Type to Search</label>
            <input
              ref={searchRef}
              className="input"
              value={searchQuery}
              onChange={handleSearchChange}
              onFocus={() => searchQuery && setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              placeholder="Type product name or scan barcode..."
              autoComplete="off"
            />
            {/* Live suggestions dropdown */}
            {showSuggestions && searchSuggestions.length > 0 && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
                background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                borderRadius: '8px', marginTop: '4px', boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                maxHeight: '240px', overflowY: 'auto'
              }}>
                {searchSuggestions.map(p => (
                  <div
                    key={p.id}
                    onMouseDown={() => selectSuggestion(p)}
                    style={{
                      padding: '0.65rem 1rem', cursor: 'pointer', display: 'flex',
                      justifyContent: 'space-between', alignItems: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(99,102,241,0.15)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{p.name}</span>
                    <span style={{ color: 'var(--accent-primary)', fontSize: '0.9rem', fontWeight: 600 }}>₹{p.price.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={{ flex: '0 0 100px' }}>
            <label>Qty</label>
            <input
              className="input"
              type="number"
              step="0.001"
              min="0.001"
              value={manualQty}
              onChange={e => setManualQty(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-success" style={{ height: '45px', flex: '0 0 auto' }}>Add ➕</button>
        </form>
      </div>

      {/* ── Invoice Table ─────────────────────────────────────────────── */}
      <div className="card invoice-card" style={{ padding: '2rem', background: '#fff', color: '#000' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 700, color: '#111' }}>ANNAMALAI SUPER MARKET</h1>
          <p style={{ margin: '0.2rem 0', color: '#555', fontSize: '0.9rem' }}>GSTIN: 33ABCDE1234FXZ5 | Ph: 9876543210</p>
          <hr style={{ margin: '1rem 0', borderColor: '#eee' }} />
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '2rem', color: '#000' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #ddd', textAlign: 'left' }}>
              <th style={{ padding: '0.75rem 0', width: '35%' }}>Item Name</th>
              <th style={{ padding: '0.75rem 0', textAlign: 'center', width: '15%' }}>Qty</th>
              <th style={{ padding: '0.75rem 0', textAlign: 'right' }}>Rate</th>
              <th style={{ padding: '0.75rem 0', textAlign: 'right', fontSize: '0.82rem' }}>SGST/CGST</th>
              <th style={{ padding: '0.75rem 0', textAlign: 'right' }}>Amount</th>
              <th className="no-print" style={{ padding: '0.75rem 0', width: '60px' }}></th>
            </tr>
          </thead>
          <tbody>
            {invoiceItems.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: '#888' }}>No items in invoice</td>
              </tr>
            ) : (
              invoiceItems.map(item => {
                const base = item.product.price * item.quantity;
                const sgst = item.product.sgst || 0;
                const cgst = item.product.cgst || 0;
                const total = base + base * ((sgst + cgst) / 100);
                return (
                  <tr key={item.id} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '0.75rem 0', fontWeight: 500 }}>
                      {item.product.name}
                    </td>
                    {/* Inline Qty Edit */}
                    <td style={{ padding: '0.75rem 0', textAlign: 'center' }}>
                      {editingQty === item.id ? (
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          style={{ width: '70px', border: '1px solid #6366f1', borderRadius: '4px', padding: '0.2rem 0.4rem', textAlign: 'center' }}
                          value={editingQtyVal}
                          onChange={e => setEditingQtyVal(e.target.value)}
                          onBlur={() => commitEditQty(item.id)}
                          onKeyDown={e => e.key === 'Enter' && commitEditQty(item.id)}
                          autoFocus
                        />
                      ) : (
                        <span
                          className="no-print"
                          onClick={() => startEditQty(item)}
                          title="Click to edit quantity"
                          style={{ cursor: 'pointer', padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'inline-block', border: '1px dashed #ccc' }}
                        >
                          {item.quantity}
                        </span>
                      )}
                      <span className="print-only">{item.quantity}</span>
                    </td>
                    <td style={{ padding: '0.75rem 0', textAlign: 'right' }}>₹{item.product.price.toFixed(2)}</td>
                    <td style={{ padding: '0.75rem 0', textAlign: 'right', fontSize: '0.8rem', color: '#555' }}>
                      {sgst > 0 || cgst > 0 ? `${sgst}%/${cgst}%` : '—'}
                    </td>
                    <td style={{ padding: '0.75rem 0', textAlign: 'right', fontWeight: 600 }}>₹{total.toFixed(2)}</td>
                    <td className="no-print" style={{ padding: '0.75rem 0', textAlign: 'center' }}>
                      <button
                        onClick={() => removeItem(item.id)}
                        style={{ background: '#ff4d4f', color: '#fff', border: 'none', borderRadius: '4px', padding: '0.2rem 0.5rem', cursor: 'pointer', fontSize: '0.8rem' }}
                      >✕</button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Totals */}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ width: '300px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #eee' }}>
              <span>Subtotal:</span>
              <span>₹{invoiceItems.reduce((s, i) => s + i.product.price * i.quantity, 0).toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '2px solid #ddd' }}>
              <span>Tax (GST):</span>
              <span>₹{invoiceItems.reduce((s, i) => s + i.product.price * i.quantity * ((i.product.sgst + i.product.cgst) / 100), 0).toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem 0', fontSize: '1.2rem', fontWeight: 700 }}>
              <span>Grand Total:</span>
              <span style={{ color: '#10b981' }}>₹{grandTotal.toFixed(2)}</span>
            </div>
            <div className="no-print" style={{ background: '#f8f9fa', padding: '1rem', borderRadius: '8px', marginTop: '1rem', border: '1px solid #e9ecef' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontWeight: 500, color: '#333' }}>Cash Given:</span>
                <input
                  type="number"
                  style={{ width: '110px', padding: '0.4rem', border: '1px solid #ccc', borderRadius: '4px', textAlign: 'right' }}
                  value={cashGiven}
                  onChange={e => setCashGiven(e.target.value)}
                  placeholder="₹ 0.00"
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: balance >= 0 ? '#10b981' : '#ef4444' }}>
                <span>Balance:</span>
                <span>₹{balance.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '3rem', color: '#666', fontSize: '0.9rem' }}>
          <p>Thank you for shopping with us!</p>
          <p>Visit Again 🙏</p>
        </div>
      </div>

      {/* ── Quick Add Product Modal ───────────────────────────────────── */}
      {showModal && (
        <div className="no-print" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card" style={{ width: '440px', maxWidth: '95%' }}>
            <h3 style={{ marginTop: 0, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>🆕 Product Not Found</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              Quickly add this product to the master &amp; invoice.
            </p>
            <form onSubmit={handleAddNewProductSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label>Product Name (English / தமிழ்)</label>
                <input
                  className="input"
                  value={newProduct.name}
                  onChange={e => setNewProduct(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. White Gram 1kg"
                  required
                />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label>Price (₹)</label>
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  value={newProduct.price}
                  onChange={e => setNewProduct(p => ({ ...p, price: e.target.value }))}
                  placeholder="0.00"
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
                <div style={{ flex: 1 }}>
                  <label>SGST (%)</label>
                  <input
                    className="input"
                    type="number"
                    step="0.1"
                    value={newProduct.sgst}
                    onChange={e => setNewProduct(p => ({ ...p, sgst: e.target.value }))}
                    placeholder="0"
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label>CGST (%)</label>
                  <input
                    className="input"
                    type="number"
                    step="0.1"
                    value={newProduct.cgst}
                    onChange={e => setNewProduct(p => ({ ...p, cgst: e.target.value }))}
                    placeholder="0"
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{ background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-primary)', padding: '0.5rem 1.2rem', borderRadius: '6px', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-success">Save &amp; Add to Invoice</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
