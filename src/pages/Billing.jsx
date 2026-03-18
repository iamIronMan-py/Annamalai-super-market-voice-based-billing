import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
export default function Billing() {
  const [masterProducts, setMasterProducts] = useState([]);
  const [invoiceItems, setInvoiceItems] = useState([]);
  
  // Voice Input State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  
  // Manual Input State
  const [searchQuery, setSearchQuery] = useState('');
  const [manualQty, setManualQty] = useState(1);
  
  // Payment State
  const [cashGiven, setCashGiven] = useState('');

  // Add Product Modal State
  const [showModal, setShowModal] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');

  const recognitionRef = useRef(null);
  const masterProductsRef = useRef([]);
  const processVoiceCommandRef = useRef(null);

  useEffect(() => {
    loadProducts();
    
    // Setup Speech Recognition
    if ('webkitSpeechRecognition' in window) {
      const recognition = new window.webkitSpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'ta-IN';
      
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event) => {
        const text = event.results[0][0].transcript.toLowerCase();
        setTranscript(text);
        // Use ref to avoid stale closure over empty masterProducts
        processVoiceCommandRef.current?.(text);
      };
      
      recognitionRef.current = recognition;
    }
  }, []);

  const loadProducts = async () => {
    const data = await db.getProducts();
    const sorted = data.sort((a, b) => b.name.length - a.name.length);
    masterProductsRef.current = sorted;
    setMasterProducts(sorted);
  };

  const parseInput = (text) => {
    const tamilNumbers = { "ஒரு": 1, "ஒன்னு": 1, "ரெண்டு": 2, "இரண்டு": 2, "மூன்று": 3, "மூணு": 3, "நான்கு": 4, "நாலு": 4 };
    const fractionWords = { "அரை": 0.5, "ஹாஃப்": 0.5, "கால்": 0.25, "முக்கால்": 0.75 };
    const unitMap = {
      "கிலோ": "kg", "kg": "kg", "ச்": "kg", "s": "kg", "kgs": "kg",
      "கிராம்": "g", "g": "g", "grams": "g",
      "லிட்டர்": "liter", "liter": "liter", "litre": "liter", "liters": "liter",
      "எம்எல்": "ml", "ml": "ml"
    };

    let quantity = 1;
    let unit = "kg";
    // Strip punctuation and normalize
    let normalizedText = text.toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, " ").replace(/\s+/g, " ").trim();

    // 1. Extract Quantity
    const slashFractionMatch = normalizedText.match(/(\d+)\/(\d+)/);
    if (slashFractionMatch) {
      quantity = parseFloat(slashFractionMatch[1]) / parseFloat(slashFractionMatch[2]);
      normalizedText = normalizedText.replace(slashFractionMatch[0], "").trim();
    } else {
      const digitMatch = normalizedText.match(/(\d+(\.\d+)?)/);
      if (digitMatch) {
        quantity = parseFloat(digitMatch[1]);
        normalizedText = normalizedText.replace(digitMatch[0], "").trim();
      } else {
        for (const [word, val] of Object.entries(tamilNumbers)) {
          if (normalizedText.includes(word)) {
            quantity = val;
            normalizedText = normalizedText.replace(word, "").trim();
            break;
          }
        }
        for (const [word, val] of Object.entries(fractionWords)) {
          if (normalizedText.includes(word)) {
            quantity = val;
            normalizedText = normalizedText.replace(word, "").trim();
            break;
          }
        }
      }
    }

    // 2. Extract Unit (Strict matching to avoid stripping letters from product names)
    const words = normalizedText.split(/\s+/);
    const cleanedWords = [];
    let unitFound = false;

    for (const word of words) {
      if (!unitFound && unitMap[word]) {
        unit = unitMap[word];
        unitFound = true;
      } else if (!unitFound && word.endsWith("ச்")) {
        // Special case for tamil "ச்" suffix
        unit = "kg";
        unitFound = true;
        const root = word.slice(0, -2).trim();
        if (root) cleanedWords.push(root);
      } else {
        cleanedWords.push(word);
      }
    }

    const product = cleanedWords.join(" ").trim();
    return { quantity, unit, product };
  };

  const processVoiceCommand = (text) => {
    const { quantity, unit, product: searchName } = parseInput(text);
    
    // Scale quantity if unit is g or ml
    let finalQty = quantity;
    if (unit === 'g' || unit === 'ml') {
      finalQty = quantity / 1000;
    }

    const query = searchName.toLowerCase().trim();
    if (!query) return;

    // Use the ref to always have the latest product list (avoid stale closure)
    const products = masterProductsRef.current;
    const matchedProduct = products.find(p => {
      const pName = p.name.toLowerCase().trim();
      return pName === query || pName.includes(query) || query.includes(pName);
    });

    if (matchedProduct) {
      addItemToInvoice(matchedProduct, finalQty);
    } else {
      setNewProductName(searchName || text);
      setNewProductPrice('');
      setShowModal(true);
    }
  };

  // Keep the ref in sync so recognition callback always calls latest version
  processVoiceCommandRef.current = processVoiceCommand;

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
          ? { ...item, quantity: item.quantity + quantity }
          : item
        );
      } else {
        return [...prev, { product, quantity, id: Date.now().toString() }];
      }
    });
  };

  const handleManualAdd = (e) => {
    e.preventDefault();
    if (!searchQuery) return;
    
    const { quantity, unit, product: searchName } = parseInput(searchQuery);
    
    let finalQty = quantity;
    if (unit === 'g' || unit === 'ml') {
      finalQty = quantity / 1000;
    }

    const query = searchName.toLowerCase();
    const matchedProduct = masterProducts.find(p => 
      p.name.toLowerCase() === query || 
      p.barcode === searchQuery ||
      p.name.toLowerCase().includes(query) ||
      query.includes(p.name.toLowerCase())
    );

    if (matchedProduct) {
      // Multiply by manualQty input field value for extra flexibility
      addItemToInvoice(matchedProduct, finalQty * parseFloat(manualQty));
      setSearchQuery('');
      setManualQty(1);
    } else {
      setNewProductName(searchName);
      setNewProductPrice('');
      setShowModal(true);
    }
  };

  const removeItem = (id) => {
    setInvoiceItems(prev => prev.filter(item => item.id !== id));
  };
  
  const handleCheckoutAndPrint = async () => {
    if (invoiceItems.length === 0) return;
    
    await db.saveInvoice({
      items: invoiceItems,
      grandTotal,
      cashGiven: cashGivenAmount,
      balance
    });
    
    window.print();
    setInvoiceItems([]);
    setCashGiven('');
  };

  const handleAddNewProductSubmit = async (e) => {
    e.preventDefault();
    if (!newProductName || !newProductPrice) return;

    const savedProduct = await db.addProduct({
      name: newProductName,
      price: parseFloat(newProductPrice) || 0,
      barcode: '',
      sgst: 0,
      cgst: 0
    });
    
    await loadProducts();
    addItemToInvoice(savedProduct, 1);
    
    setShowModal(false);
    setSearchQuery('');
  };

  // Calculations
  const grandTotal = invoiceItems.reduce((sum, item) => {
    const base = item.product.price * item.quantity;
    const taxes = base * ((item.product.sgst + item.product.cgst) / 100);
    return sum + base + taxes;
  }, 0);
  
  const cashGivenAmount = parseFloat(cashGiven) || 0;
  const balance = cashGivenAmount - grandTotal;

  return (
    <div style={{ padding: '2rem', position: 'relative' }}>
      <header className="no-print" style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 className="header-title">Billing Dashboard</h2>
          <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0' }}>Voice-enabled smart billing system</p>
        </div>
        <button onClick={handleCheckoutAndPrint} className="btn-primary">Checkout & Print</button>
      </header>

      {/* Voice Input Section */}
      <div className="card no-print" style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '1rem', background: isListening ? 'rgba(99, 102, 241, 0.1)' : 'var(--bg-secondary)', border: isListening ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)' }}>
        <button 
          onClick={toggleListen}
          className={isListening ? 'btn-danger' : 'btn-primary'}
          style={{ width: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
        >
          {isListening ? 'Listening...' : 'Tamil Voice🎙️'}
        </button>
        <div style={{ flex: 1, color: 'var(--text-secondary)', fontStyle: 'italic' }}>
          {transcript ? `I heard: "${transcript}"` : "Click and say '1 kilo vella ulunthu'"}
        </div>
      </div>
      
      {/* Manual Add Section */}
      <div className="card no-print" style={{ marginBottom: '2rem' }}>
        <h3 style={{ marginTop: 0, marginBottom: '1rem', color: 'var(--text-primary)', fontSize: '1.1rem' }}>Manual Entry</h3>
        <form onSubmit={handleManualAdd} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
          <div style={{ flex: 2 }}>
            <label>Product Name or Barcode</label>
            <input 
              className="input" 
              value={searchQuery} 
              onChange={e => setSearchQuery(e.target.value)} 
              placeholder="Scan Barcode or Type Name"
              list="product-list"
            />
            <datalist id="product-list">
              {masterProducts.map(p => <option key={p.id} value={p.name} />)}
            </datalist>
          </div>
          <div style={{ flex: 1 }}>
            <label>Qty</label>
            <input 
              className="input" 
              type="number" 
              step="0.01"
              value={manualQty} 
              onChange={e => setManualQty(e.target.value)} 
            />
          </div>
          <button type="submit" className="btn-success" style={{ height: '45px' }}>Add</button>
        </form>
      </div>

      {/* Invoice Form */}
      <div className="card invoice-card" style={{ padding: '2rem', background: '#fff', color: '#000' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 700, color: '#111' }}>ANNAMALAI SUPER MARKET</h1>
          <p style={{ margin: '0.2rem 0', color: '#555', fontSize: '0.9rem' }}>GSTIN: 33ABCDE1234FXZ5 | Ph: 9876543210</p>
          <hr style={{ margin: '1rem 0', borderColor: '#eee' }} />
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '2rem', color: '#000' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #ddd', textAlign: 'left' }}>
              <th style={{ padding: '0.75rem 0', width: '40%' }}>Item Name</th>
              <th style={{ padding: '0.75rem 0', textAlign: 'center' }}>Qty</th>
              <th style={{ padding: '0.75rem 0', textAlign: 'right' }}>Rate</th>
              <th style={{ padding: '0.75rem 0', textAlign: 'right' }}>Tax %</th>
              <th style={{ padding: '0.75rem 0', textAlign: 'right' }}>Amount</th>
              <th className="no-print" style={{ padding: '0.75rem 0', textAlign: 'center' }}></th>
            </tr>
          </thead>
          <tbody>
            {invoiceItems.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: '#888' }}>No items in invoice</td>
              </tr>
            ) : (
              invoiceItems.map((item) => {
                const base = item.product.price * item.quantity;
                const taxRate = item.product.sgst + item.product.cgst;
                const total = base + (base * (taxRate / 100));
                
                return (
                  <tr key={item.id} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '0.75rem 0', fontWeight: 500 }}>{item.product.name}</td>
                    <td style={{ padding: '0.75rem 0', textAlign: 'center' }}>{item.quantity}</td>
                    <td style={{ padding: '0.75rem 0', textAlign: 'right' }}>₹{item.product.price.toFixed(2)}</td>
                    <td style={{ padding: '0.75rem 0', textAlign: 'right', fontSize: '0.85rem', color: '#555' }}>
                      {taxRate}%
                    </td>
                    <td style={{ padding: '0.75rem 0', textAlign: 'right', fontWeight: 600 }}>₹{total.toFixed(2)}</td>
                    <td className="no-print" style={{ padding: '0.75rem 0', textAlign: 'center' }}>
                      <button onClick={() => removeItem(item.id)} style={{ background: '#ff4d4f', color: '#fff', border: 'none', borderRadius: '4px', padding: '0.2rem 0.5rem', cursor: 'pointer' }}>x</button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>

        {/* Totals Section */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-start' }}>
          <div style={{ width: '300px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #eee' }}>
              <span>Subtotal:</span>
              <span>₹{invoiceItems.reduce((s, i) => s + (i.product.price * i.quantity), 0).toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '2px solid #ddd' }}>
              <span>Tax (GST):</span>
              <span>₹{invoiceItems.reduce((s, i) => s + (i.product.price * i.quantity * ((i.product.sgst + i.product.cgst)/100)), 0).toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem 0', fontSize: '1.2rem', fontWeight: 700 }}>
              <span>Grand Total:</span>
              <span style={{ color: 'var(--accent-hover)' }}>₹{grandTotal.toFixed(2)}</span>
            </div>
            
            <div className="no-print" style={{ background: '#f8f9fa', padding: '1rem', borderRadius: '8px', marginTop: '1rem', border: '1px solid #e9ecef' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontWeight: 500, color: '#333' }}>Cash Given:</span>
                <input 
                  type="number" 
                  style={{ width: '100px', padding: '0.4rem', border: '1px solid #ccc', borderRadius: '4px', textAlign: 'right' }} 
                  value={cashGiven}
                  onChange={(e) => setCashGiven(e.target.value)}
                  placeholder="₹ 0.00"
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, color: balance >= 0 ? '#10b981' : '#ef4444' }}>
                <span>Balance:</span>
                <span>₹{balance.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
        
        <div style={{ textAlign: 'center', marginTop: '3rem', color: '#666', fontSize: '0.9rem' }}>
          <p>Thank you for shopping with us!</p>
          <p>Visit Again</p>
        </div>
      </div>

      {/* Add Product Modal Overlay */}
      {showModal && (
        <div className="no-print" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card" style={{ width: '400px', maxWidth: '90%' }}>
            <h3 style={{ marginTop: 0, marginBottom: '1.5rem', color: 'var(--text-primary)' }}>Product Not Found</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>Would you like to quickly add this missing product to the master?</p>
            <form onSubmit={handleAddNewProductSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label>Product Name</label>
                <input className="input" value={newProductName} onChange={e => setNewProductName(e.target.value)} required />
              </div>
              <div style={{ marginBottom: '1.5rem' }}>
                <label>Price (₹)</label>
                <input className="input" type="number" step="0.01" value={newProductPrice} onChange={e => setNewProductPrice(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-danger" style={{ background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>Cancel</button>
                <button type="submit" className="btn-success">Save & Add</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
