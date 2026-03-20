import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import { parseInput, splitMultipleItems, normalizeQuery, isWholeWordMatch, normalizeForMatch, fuzzyMatch } from '../utils/parser';

const tamilToEnglishMap = {
  'வெள்ளை உளுந்து': 'White Gram', 'சர்க்கரை': 'Sugar', 'அரிசி': 'Rice',
  'பருப்பு': 'Dal', 'உப்பு': 'Salt', 'மிளகாய்': 'Chili',
  'மஞ்சள்': 'Turmeric', 'கடுகு': 'Mustard', 'சீரகம்': 'Cumin',
  'மிளகு': 'Pepper', 'வெந்தயம்': 'Fenugreek', 'சோம்பு': 'Fennel'
};

export default function Billing({ invoiceItems, setInvoiceItems }) {
  const [masterProducts, setMasterProducts] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState('billing');
  const [transcript, setTranscript] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchSuggestions, setSearchSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [manualQty, setManualQty] = useState(1);
  const [cashGiven, setCashGiven] = useState('');
  const [customerInfo, setCustomerInfo] = useState({ name: '', phone: '' });

  const [showModal, setShowModal] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', price: '' });

  const recognitionRef = useRef(null);
  const masterProductsRef = useRef([]);
  const listeningTargetRef = useRef('billing');

  useEffect(() => {
    loadProducts();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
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
    const q = val.toLowerCase();
    const suggestions = masterProducts.filter(p => {
      const name = p.name.toLowerCase();
      return name.includes(q) || (p.barcode && p.barcode.includes(q)) || fuzzyMatch(p.name, q);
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

      // Priority matching
      let matched = allProducts.find(p => p.name.toLowerCase() === query);
      if (!matched) matched = allProducts.find(p => isWholeWordMatch(p.name.toLowerCase(), query));
      if (!matched) matched = allProducts.find(p => p.name.toLowerCase().includes(query));

      if (matched) {
        addItemToInvoice(matched, quantity);
      } else {
        setNewProduct({ name: searchName || itemText, price: '' });
        setShowModal(true);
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

  const total = invoiceItems.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  const balance = (parseFloat(cashGiven) || 0) - total;

  const handleCheckout = async () => {
    if (invoiceItems.length === 0) return;
    await db.saveInvoice({
      items: invoiceItems,
      total,
      customer: customerInfo,
      cashGiven: parseFloat(cashGiven) || 0,
      balance
    });
    window.print();
    setInvoiceItems([]);
    setCustomerInfo({ name: '', phone: '' });
    setCashGiven('');
    alert('Bill printed & saved!');
  };

  const toggleListen = (target) => {
    listeningTargetRef.current = target;
    setListeningTarget(target);
    recognitionRef.current?.start();
  };

  return (
    <div style={{ background: '#f5f5f5', color: '#333', padding: '1rem', minHeight: '100%' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 400px) 1fr', gap: '20px' }}>
        
        {/* Left Side: Controls */}
        <div className="no-print">
          <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', marginBottom: '20px' }}>
            <h2>Billing Dashboard</h2>
            <button 
              onClick={() => toggleListen('billing')}
              style={{
                width: '100%', padding: '1rem', marginBottom: '1rem', borderRadius: '8px', 
                border: 'none', background: isListening ? '#ef4444' : '#6366f1', color: '#fff', 
                fontWeight: 700, cursor: 'pointer'
              }}
            >
              {isListening ? '🛑 Stop Listening' : '🎙️ Click to Speak (Voice Command)'}
            </button>
            <p style={{ fontSize: '0.85rem', color: '#666' }}>{transcript}</p>

            <hr style={{ margin: '1.5rem 0', borderColor: '#eee' }} />

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Manual Product Search</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => {setSearchQuery(e.target.value); performSearch(e.target.value);}}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search item..."
                  style={{ flex: 1, padding: '0.65rem', border: '1px solid #ddd', borderRadius: '4px' }}
                />
                <button onClick={() => toggleListen('manual')} style={{ padding: '0.6rem', border: '1px solid #ddd', borderRadius: '4px' }}>🎤</button>
              </div>
              {showSuggestions && searchSuggestions.length > 0 && (
                <div style={{ background: '#fff', border: '1px solid #ddd', borderRadius: '4px', marginTop: '4px', maxHeight: '200px', overflowY: 'auto' }}>
                  {searchSuggestions.map(p => (
                    <div 
                      key={p.id} 
                      onClick={() => {addItemToInvoice(p, manualQty); setSearchQuery(''); setShowSuggestions(false);}}
                      style={{ padding: '0.5rem 1rem', cursor: 'pointer', borderBottom: '1px solid #eee' }}
                    >
                      {p.name} - ₹{p.price}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Quantity</label>
              <input 
                type="number" 
                value={manualQty} 
                onChange={(e) => setManualQty(parseFloat(e.target.value) || 1)}
                style={{ width: '100%', padding: '0.65rem', border: '1px solid #ddd', borderRadius: '4px' }}
              />
            </div>
          </div>

          <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
            <h3>Customer Details</h3>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>Name</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="text" 
                  value={customerInfo.name} 
                  onChange={(e) => setCustomerInfo({...customerInfo, name: e.target.value})}
                  style={{ flex: 1, padding: '0.65rem', border: '1px solid #ddd', borderRadius: '4px' }}
                />
                <button onClick={() => toggleListen('customerName')} style={{ padding: '0.6rem', border: '1px solid #ddd', borderRadius: '4px' }}>🎤</button>
              </div>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>Phone</label>
              <input 
                type="text" 
                value={customerInfo.phone} 
                onChange={(e) => setCustomerInfo({...customerInfo, phone: e.target.value})}
                style={{ width: '100%', padding: '0.65rem', border: '1px solid #ddd', borderRadius: '4px' }}
              />
            </div>
          </div>
        </div>

        {/* Right Side: Invoice View */}
        <div>
          <div style={{ background: '#fff', padding: '2rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', color: '#000', minHeight: '600px' }}>
            <center>
              <h1 style={{ margin: 0 }}>ANNAMALAI MALIGAI</h1>
              <p>Super Market, Ph: +91 99440 09490</p>
              <hr style={{ border: '1px dashed #000', margin: '1.5rem 0' }} />
            </center>

            <table style={{ width: '100%', borderCollapse: 'collapse', color: '#000' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #000', textAlign: 'left' }}>
                  <th style={{ padding: '0.5rem 0' }}>Item Name</th>
                  <th style={{ padding: '0.5rem 0', textAlign: 'center' }}>Qty</th>
                  <th style={{ padding: '0.5rem 0', textAlign: 'right' }}>Rate</th>
                  <th style={{ padding: '0.5rem 0', textAlign: 'right' }}>Total</th>
                  <th className="no-print" style={{ width: '40px' }}></th>
                </tr>
              </thead>
              <tbody>
                {invoiceItems.map(item => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '0.5rem 0' }}>{item.product.name}</td>
                    <td style={{ padding: '0.5rem 0', textAlign: 'center' }}>{item.quantity}</td>
                    <td style={{ padding: '0.5rem 0', textAlign: 'right' }}>₹{item.product.price}</td>
                    <td style={{ padding: '0.5rem 0', textAlign: 'right' }}>₹{(item.product.price * item.quantity).toFixed(2)}</td>
                    <td className="no-print" style={{ textAlign: 'right' }}>
                      <button onClick={() => removeItem(item.id)} style={{ color: '#ef4444', border: 'none', background: 'none', cursor: 'pointer' }}>✕</button>
                    </td>
                  </tr>
                ))}
                {invoiceItems.length === 0 && (
                  <tr><td colSpan="5" style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>No items added</td></tr>
                )}
              </tbody>
            </table>

            <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <div style={{ width: '250px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.5rem', fontWeight: 800, borderTop: '2px solid #000', paddingTop: '1rem' }}>
                  <span>Total:</span>
                  <span>₹{total.toFixed(2)}</span>
                </div>
                <div className="no-print" style={{ marginTop: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.9rem', color: '#666' }}>Cash Received</label>
                  <input 
                    type="number" 
                    value={cashGiven} 
                    onChange={(e) => setCashGiven(e.target.value)}
                    style={{ width: '100%', padding: '0.5rem', fontSize: '1.2rem', fontWeight: 700, border: '1px solid #ddd' }}
                    placeholder="₹ 0.00"
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontWeight: 700, color: balance >= 0 ? '#10b981' : '#ef4444' }}>
                     <span>Balance Return:</span>
                     <span>₹{balance.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            <center className="print-only" style={{ marginTop: '3rem' }}>
              <p>Thank you for shopping! 🙏</p>
              <p>Visit Again</p>
            </center>
          </div>

          <div style={{ marginTop: '20px' }} className="no-print">
            <button 
              onClick={handleCheckout}
              style={{
                width: '100%', padding: '1.25rem', borderRadius: '8px', border: 'none', 
                background: '#10b981', color: '#fff', fontSize: '1.2rem', fontWeight: 700, cursor: 'pointer'
              }}
            >
              🛒 Complete Order & Print Receipt
            </button>
          </div>
        </div>
      </div>

      {/* Quick Add Modal */}
      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#fff', padding: '2rem', borderRadius: '8px', width: '400px' }}>
            <h3>Product Not Found</h3>
            <p>Add price for "{newProduct.name}"</p>
            <input 
              type="number" 
              placeholder="Price" 
              value={newProduct.price}
              onChange={(e) => setNewProduct({...newProduct, price: e.target.value})}
              style={{ width: '100%', padding: '0.65rem', marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                onClick={async () => {
                  const p = await db.addProduct({ name: newProduct.name, price: parseFloat(newProduct.price) || 0 });
                  addItemToInvoice(p, 1);
                  setShowModal(false);
                }}
                style={{ flex: 1, padding: '0.65rem', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '4px' }}
              >
                Add & Save
              </button>
              <button onClick={() => setShowModal(false)} style={{ flex: 1, padding: '0.65rem', background: '#eee', border: 'none', borderRadius: '4px' }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff !important; }
        }
      `}</style>
    </div>
  );
}
