import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import { parseInput, splitMultipleItems, normalizeQuery, isWholeWordMatch, normalizeForMatch, fuzzyMatch } from '../utils/parser';
import { Mic, Search, Plus, Trash2, Printer, CheckCircle, Package, User, CreditCard, ChevronDown, Sparkles, X } from 'lucide-react';

export default function Billing({ invoiceItems, setInvoiceItems }) {
  const [masterProducts, setMasterProducts] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState('billing');
  const [voiceLang, setVoiceLang] = useState('ta-IN');
  const [transcript, setTranscript] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchSuggestions, setSearchSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [manualQty, setManualQty] = useState(1);
  const searchRef = useRef(null);

  const [cashGiven, setCashGiven] = useState('');
  const [customerInfo, setCustomerInfo] = useState({ name: '', phone: '' });

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', price: '' });

  const recognitionRef = useRef(null);
  const masterProductsRef = useRef([]);
  const listeningTargetRef = useRef('billing');

  // Simple Thanglish to Tamil mapping
  const thanglishMap = {
    'vella': 'வெள்ளை', 'olunthu': 'உளுந்து', 'arisi': 'அரிசி',
    'paruppu': 'பருப்பு', 'uppu': 'உப்பு', 'milagai': 'மிளகாய்',
    'thool': 'தூள்', 'manjal': 'மஞ்சள்', 'kadugu': 'கடுகு'
  };

  const localNormalizeQuery = (text) => {
    let q = text.toLowerCase().trim();
    for (const [eng, tam] of Object.entries(thanglishMap)) {
      if (q.includes(eng)) q = q.replace(eng, tam);
    }
    return q;
  };

  useEffect(() => {
    loadProducts();
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SR();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        setTranscript(text);
        if (event.results[0].isFinal) {
          onVoiceResult(text);
        }
      };
      recognitionRef.current = recognition;
    }
  }, []);

  const onVoiceResult = (text) => {
    const target = listeningTargetRef.current;
    if (target === 'manual') {
      setSearchQuery(text);
      performSearch(text);
    } else if (target === 'customerName') {
      setCustomerInfo(c => ({...c, name: text}));
    } else {
      processVoiceCommand(text);
    }
  };

  const loadProducts = async () => {
    const data = await db.getProducts();
    masterProductsRef.current = data;
    setMasterProducts(data);
  };

  const performSearch = (val) => {
    if (!val.trim()) {
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    const q = localNormalizeQuery(val);
    const rawQ = val.toLowerCase();
    const suggestions = masterProducts.filter(p => {
      const name = p.name.toLowerCase();
      if (name.includes(rawQ) || name.includes(q)) return true;
      if (p.barcode && p.barcode.includes(rawQ)) return true;
      return fuzzyMatch(p.name, q);
    }).slice(0, 5);
    setSearchSuggestions(suggestions);
    setShowSuggestions(true);
  };

  const processVoiceCommand = (text) => {
    const items = splitMultipleItems(text);
    const allProducts = masterProductsRef.current;
    
    items.forEach(itemText => {
      const { quantity, unit, product: searchName } = parseInput(itemText);
      const query = normalizeQuery(searchName || itemText);
      if (!query) return;

      console.log('Voice matching for:', query, 'Quantity:', quantity);
      
      // 1. Prioritize Exact/Whole-Word Matches first
      let matched = allProducts.find(p => {
        const pName = p.name.toLowerCase();
        return pName === query || pName === normalizeForMatch(query);
      });

      // 2. Search for whole-word inclusions (More specific)
      if (!matched) {
        matched = allProducts.find(p => isWholeWordMatch(p.name.toLowerCase(), query));
      }

      // 3. Fallback to generic includes (Less specific)
      if (!matched) {
        matched = allProducts.find(p => p.name.toLowerCase().includes(query));
      }

      // 4. Fallback to reverse includes (e.g. "Sugar" matches "Sugar 1kg")
      if (!matched) {
        matched = allProducts.find(p => query.includes(p.name.toLowerCase()));
      }

      if (matched) {
        console.log('Voice match SUCCESS:', matched.name);
        addItemToInvoice(matched, quantity);
      } else {
        console.log('Voice match FAILED for:', query);
        setNewProduct({ name: searchName || itemText, price: '' });
        setShowQuickAdd(true);
      }
    });
  };

  const addItemToInvoice = (product, quantity) => {
    setInvoiceItems(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [...prev, { id: Date.now().toString(), product, quantity }];
    });
  };

  const removeItem = (id) => setInvoiceItems(prev => prev.filter(i => i.id !== id));

  const subtotal = invoiceItems.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  const totalItems = invoiceItems.reduce((acc, item) => acc + item.quantity, 0);

  const handleCheckout = async () => {
    if (invoiceItems.length === 0) return;
    
    const invoiceData = {
      items: invoiceItems,
      total: subtotal,
      customer: customerInfo,
      cashGiven: parseFloat(cashGiven) || 0,
      balance: (parseFloat(cashGiven) || 0) - subtotal
    };

    await db.saveInvoice(invoiceData);
    window.print();
    setInvoiceItems([]);
    setCustomerInfo({ name: '', phone: '' });
    setCashGiven('');
    alert('Bill checked out & printed!');
  };

  return (
    <div className="billing-container fade-in">
      <div className="billing-grid">
        {/* Left Side: Controls */}
        <div className="controls-section no-print">
          <header className="page-header">
            <h1 className="header-title">Billing Dashboard</h1>
            <p className="header-subtitle">Express Checkout System</p>
          </header>

          <div className={`voice-card ${isListening ? 'active' : ''}`} onClick={() => {
            listeningTargetRef.current = 'billing';
            recognitionRef.current?.start();
          }}>
            <div className="voice-icon-box">
              <Mic size={24} className={isListening ? 'pulse' : ''} />
            </div>
            <div className="voice-text">
              <h3>{isListening ? 'Listening...' : 'Voice Command Entry'}</h3>
              <p>{isListening ? transcript || 'Speak now...' : 'Say items like: "1kg Sugar"'}</p>
            </div>
          </div>

          <div className="card manual-card shadow-lg">
            <h4 className="section-title">Manual Add</h4>
            <div className="search-box">
              <div className="input-with-icon">
                <Search size={20} className="icon" />
                <input 
                  type="text" 
                  className="input" 
                  placeholder="Search item or scan barcode..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    performSearch(e.target.value);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  ref={searchRef}
                />
              </div>
              
              {showSuggestions && searchSuggestions.length > 0 && (
                <div className="suggestions-dropdown glass">
                  {searchSuggestions.map(p => (
                    <div 
                      key={p.id} 
                      className="suggestion-item"
                      onClick={() => {
                        addItemToInvoice(p, manualQty);
                        setSearchQuery('');
                        setShowSuggestions(false);
                      }}
                    >
                      <Package size={16} />
                      <div className="s-info">
                        <span className="s-name">{p.name}</span>
                        <span className="s-price">₹{p.price}</span>
                      </div>
                      <Plus size={16} className="add-icon" />
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="manual-actions" style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <div style={{ flex: 0.4 }}>
                <span className="label">Qty</span>
                <input 
                  type="number" 
                  className="input" 
                  value={manualQty} 
                  onChange={(e) => setManualQty(parseFloat(e.target.value) || 1)}
                />
              </div>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => performSearch(searchQuery)}>
                Add Product
              </button>
            </div>
          </div>

          <div className="card customer-card">
            <h4 className="section-title">Customer Details</h4>
            <div className="form-grid">
              <div className="form-group">
                <label className="label">Name</label>
                <div className="input-with-icon">
                  <input 
                    type="text" 
                    className="input" 
                    placeholder="Enter name" 
                    value={customerInfo.name}
                    onChange={(e) => setCustomerInfo({...customerInfo, name: e.target.value})}
                  />
                  <Mic size={14} className="icon-end clickable" onClick={() => {
                    listeningTargetRef.current = 'customerName';
                    recognitionRef.current?.start();
                  }} />
                </div>
              </div>
              <div className="form-group">
                <label className="label">Phone</label>
                <input 
                  type="text" 
                  className="input" 
                  placeholder="+91..."
                  value={customerInfo.phone}
                  onChange={(e) => setCustomerInfo({...customerInfo, phone: e.target.value})}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Invoice Preview */}
        <div className="invoice-section">
          <div className="invoice-header no-print">
            <div className="status-badge">
              <Sparkles size={14} /> ACTIVE BILL
            </div>
            <div className="invoice-actions">
              <button className="btn btn-ghost" onClick={() => setInvoiceItems([])}>
                <Trash2 size={18} /> Clear Bill
              </button>
            </div>
          </div>

          <div className="invoice-card card glass shadow-lg">
            {/* Print Header */}
            <div className="print-header print-only">
              <center>
                <h1 style={{fontSize: '24pt', fontWeight: 800}}>ANNAMALAI MALIGAI</h1>
                <p>Super Market, Trichy Road, Tamil Nadu</p>
                <p>Ph: +91 99440 09490</p>
                <hr style={{border: '1px dashed #000', margin: '20px 0'}} />
              </center>
            </div>

            <table className="invoice-table">
              <thead>
                <tr>
                  <th>Product Description</th>
                  <th className="t-center">Qty</th>
                  <th className="t-right">Price</th>
                  <th className="t-right">Total</th>
                  <th className="no-print" style={{width: '40px'}}></th>
                </tr>
              </thead>
              <tbody>
                {invoiceItems.map(item => (
                  <tr key={item.id} className="fade-in">
                    <td>
                      <div className="item-name">{item.product.name}</div>
                      <div className="item-meta">Base: ₹{item.product.price}</div>
                    </td>
                    <td className="t-center">
                      <span className="qty-wrap">{item.quantity}</span>
                    </td>
                    <td className="t-right">₹{item.product.price}</td>
                    <td className="t-right font-bold" style={{ color: 'var(--accent-primary)' }}>₹{(item.product.price * item.quantity).toFixed(2)}</td>
                    <td className="t-right no-print">
                      <button className="delete-btn" onClick={() => removeItem(item.id)}>
                        <X size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {invoiceItems.length === 0 && (
                  <tr>
                    <td colSpan="5" className="empty-state">
                      <Package size={48} style={{ opacity: 0.1, marginBottom: '16px' }} />
                      <p>Start adding items to create an invoice</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="invoice-footer">
              <div className="totals-box">
                <div className="total-row">
                  <span>Subtotal</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="total-row grand-total">
                  <span>TOTAL AMOUNT</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Payment Section */}
            <div className="payment-footer no-print">
               <div className="form-group">
                 <label className="label">Cash Received (₹)</label>
                 <input 
                  type="number" 
                  className="big-input" 
                  value={cashGiven} 
                  onChange={(e) => setCashGiven(e.target.value)}
                  placeholder="0.00"
                 />
               </div>
               <div className="balance-indicator card">
                  <CreditCard size={20} />
                  <div className="indicator-text">
                    <span className="label">Change Due</span>
                    <span className={`value ${parseFloat(cashGiven) >= subtotal ? 'text-success' : 'text-danger'}`}>
                      ₹{(parseFloat(cashGiven) > 0 ? (parseFloat(cashGiven) - subtotal).toFixed(2) : '0.00')}
                    </span>
                  </div>
               </div>
            </div>
            
            <div className="print-footer print-only">
               <hr style={{border: '1px dashed #000', margin: '20px 0'}} />
               <center>
                 <p>Thank you for shopping with us!</p>
                 <p>Visit Again 🙏</p>
               </center>
            </div>
          </div>

          <div className="final-checkout no-print">
            <button className="checkout-btn shadow-lg" onClick={handleCheckout}>
              <Printer size={20} /> Complete Payment & Print Bill
            </button>
          </div>
        </div>
      </div>

      <style jsx>{`
        .billing-container {
          padding: 32px;
          height: 100%;
        }

        .billing-grid {
          display: grid;
          grid-template-columns: 400px 1fr;
          gap: 40px;
          height: 100%;
        }

        .controls-section {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .voice-card {
          background: linear-gradient(135deg, var(--accent-primary) 0%, #4f46e5 100%);
          color: white;
          padding: 24px;
          border-radius: var(--border-radius-lg);
          display: flex;
          align-items: center;
          gap: 20px;
          cursor: pointer;
          transition: var(--transition);
        }

        .voice-card.active {
          box-shadow: 0 0 0 4px var(--accent-soft), 0 10px 30px var(--accent-glow);
        }

        .voice-icon-box {
          width: 50px;
          height: 50px;
          background: rgba(255,255,255,0.2);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pulse { animation: pulseAnim 1s infinite alternate; }
        @keyframes pulseAnim {
          from { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,255,255,0.4); }
          to { transform: scale(1.1); box-shadow: 0 0 20px 0 rgba(255,255,255,0.4); }
        }

        .section-title {
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--text-tertiary);
          text-transform: uppercase;
          letter-spacing: 1px;
          margin-bottom: 20px;
        }

        .input-with-icon {
          position: relative;
          display: flex;
          align-items: center;
        }

        .input-with-icon .icon {
          position: absolute;
          left: 12px;
          color: var(--text-tertiary);
        }

        .input-with-icon .input {
          padding-left: 44px;
        }

        .suggestions-dropdown {
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          z-index: 100;
          margin-top: 8px;
          border-radius: var(--border-radius-md);
          overflow: hidden;
          background: var(--bg-secondary);
        }

        .suggestion-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          cursor: pointer;
          transition: var(--transition);
        }

        .suggestion-item:hover {
          background: var(--accent-soft);
        }

        .s-info { flex: 1; }
        .s-name { display: block; font-weight: 500; font-size: 0.9rem; }
        .s-price { color: var(--accent-primary); font-size: 0.8rem; font-weight: 600; }

        .invoice-section {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .invoice-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .status-badge {
          background: var(--accent-soft);
          color: var(--accent-primary);
          padding: 6px 14px;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 1px;
        }

        .invoice-card {
          flex: 1;
          display: flex;
          flex-direction: column;
          padding: 32px;
          min-height: 500px;
        }

        .invoice-table {
          width: 100%;
          border-collapse: collapse;
        }

        .invoice-table th {
          text-align: left;
          font-size: 0.75rem;
          color: var(--text-tertiary);
          text-transform: uppercase;
          padding: 16px;
          border-bottom: 1px solid var(--border-color);
        }

        .invoice-table td {
          padding: 16px;
          border-bottom: 1px solid var(--border-color);
        }

        .item-name { font-weight: 600; font-size: 0.95rem; }
        .item-meta { font-size: 0.7rem; color: var(--text-tertiary); margin-top: 2px; }

        .qty-wrap {
          background: var(--bg-tertiary);
          padding: 6px 12px;
          border-radius: 6px;
          font-weight: 600;
          font-size: 0.9rem;
        }

        .delete-btn {
          background: transparent;
          border: none;
          color: var(--text-tertiary);
          cursor: pointer;
        }

        .delete-btn:hover { color: var(--danger); }

        .invoice-footer {
          margin-top: auto;
          display: flex;
          justify-content: flex-end;
          padding-top: 32px;
        }

        .totals-box { width: 300px; }
        .total-row {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          font-weight: 500;
          color: var(--text-secondary);
        }

        .grand-total {
          margin-top: 16px;
          padding-top: 16px;
          border-top: 2px solid var(--border-color);
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .payment-footer {
          margin-top: 40px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 24px;
        }

        .big-input {
          width: 100%;
          background: transparent;
          border: none;
          border-bottom: 2px solid var(--border-color);
          font-size: 2.5rem;
          font-weight: 800;
          color: var(--text-primary);
          outline: none;
          padding-bottom: 8px;
        }

        .balance-indicator {
          display: flex;
          align-items: center;
          gap: 16px;
          background: var(--bg-tertiary);
          padding: 16px 24px;
        }

        .indicator-text .label { display: block; font-size: 0.7rem; text-transform: uppercase; }
        .indicator-text .value { font-size: 1.5rem; font-weight: 800; }

        .checkout-btn {
          width: 100%;
          background: var(--success);
          color: white;
          padding: 24px;
          border-radius: var(--border-radius-lg);
          border: none;
          font-size: 1.15rem;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          transition: var(--transition);
        }

        .checkout-btn:hover { transform: translateY(-2px); filter: brightness(1.1); }

        .empty-state {
          text-align: center;
          padding: 100px 0 !important;
          color: var(--text-tertiary);
        }

        .t-center { text-align: center; }
        .t-right { text-align: right; }
        .text-success { color: var(--success); }
        .text-danger { color: var(--danger); }
        .font-bold { font-weight: 700; }
        .no-print { display: block; }
        .print-only { display: none; }

        @media print {
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          .invoice-card { box-shadow: none !important; border: none !important; padding: 0 !important; width: 100% !important; }
          .invoice-table th, .invoice-table td { padding: 8px !important; border-bottom: 1px solid #000 !important; }
          .grand-total { border-top: 2px solid #000 !important; }
        }
      `}</style>
    </div>
  );
}
