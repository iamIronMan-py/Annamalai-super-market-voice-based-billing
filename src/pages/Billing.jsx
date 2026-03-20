import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import { parseInput, splitMultipleItems, normalizeQuery, isWholeWordMatch, normalizeForMatch, fuzzyMatch } from '../utils/parser';

// ─── Constants ────────────────────────────────────────────────────────────────
const tamilToEnglishMap = {
  'வெள்ளை உளுந்து': 'White Gram',
  'சர்க்கரை': 'Sugar',
  'அரிசி': 'Rice',
  'பருப்பு': 'Dal',
  'உப்பு': 'Salt',
  'மிளகாய்': 'Chili',
  'மஞ்சள்': 'Turmeric',
  'கடுகு': 'Mustard',
  'சீரகம்': 'Cumin',
  'மிளகு': 'Pepper',
  'வெந்தயம்': 'Fenugreek',
  'சோம்பு': 'Fennel',
  'ஏலக்காய்': 'Cardamom',
  'கிராம்பு': 'Clove',
  'பட்டை': 'Cinnamon',
  'பாசிப்பருப்பு': 'Moong Dal',
  'கடலைப்பருப்பு': 'Chana Dal',
  'துவரம்பருப்பு': 'Toor Dal',
  'உளுத்தம் பருப்பு': 'Urad Dal',
  'புளி': 'Tamarind',
  'தேங்காய்': 'Coconut',
  'வெங்காயம்': 'Onion',
  'தக்காளி': 'Tomato',
  'பூண்டு': 'Garlic',
  'இஞ்சி': 'Ginger',
  'பாலீஷ் அரிசி': 'Polished Rice',
  'பொன்னி அரிசி': 'Ponni Rice',
  'சீரக சம்பா': 'Seeraga Samba',
  'நல்லெண்ணெய்': 'Sesame Oil',
  'தேங்காய் எண்ணெய்': 'Coconut Oil',
  'கடலை எண்ணெய்': 'Groundnut Oil',
  'நெய்': 'Ghee',
  'பால்': 'Milk',
  'தயிர்': 'Curd',
  'வெண்ணெய்': 'Butter',
  'பன்னீர்': 'Paneer',
  'முட்டை': 'Egg',
  'ஆட்டா': 'Atta',
  'மைதா': 'Maida',
  'ரவை': 'Rava',
  'சேமியா': 'Vermicelli',
  'அவலோ': 'Poha',
  'பேரீச்சம்பழம்': 'Dates',
  'முந்திரி': 'Cashew',
  'திராட்சை': 'Raisins',
  'பாதாம்': 'Almond',
};

export default function Billing({ invoiceItems, setInvoiceItems }) {
  const [masterProducts, setMasterProducts] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState('billing'); // 'billing' or 'manual'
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
  const [newProduct, setNewProduct] = useState({ name: '', price: '' });

  // Inline quantity editing
  const [editingQty, setEditingQty] = useState(null); // item.id
  const [editingQtyVal, setEditingQtyVal] = useState('');

  const recognitionRef = useRef(null);
  const masterProductsRef = useRef([]);
  const processVoiceRef = useRef(null);
  const listeningTargetRef = useRef('billing');

  // Unified voice result handler to avoid stale closures
  const onVoiceResult = (text) => {
    const target = listeningTargetRef.current;
    if (target === 'manual') {
      setSearchQuery(text);
      performSearch(text);
    } else if (target === 'newProduct') {
      setNewProduct(p => ({ ...p, name: text }));
    } else if (target === 'newProductPrice') {
      const price = text.replace(/[^0-9.]/g, '');
      if (price) setNewProduct(p => ({ ...p, price }));
    } else {
      setTranscript(text);
      processVoiceRef.current?.(text);
    }
  };
  const onVoiceResultRef = useRef(onVoiceResult);
  onVoiceResultRef.current = onVoiceResult;

  useEffect(() => {
    loadProducts();

    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SR();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => {
        setIsListening(false);
      };
      recognition.onresult = (event) => {
        let text = event.results[0][0].transcript;
        // Immediate cleaning of shorthands in raw text
        text = text.replace(/(\d+)\s*கு(\s|$)/g, '$1 கிராம்$2')
          .replace(/(\d+)\s*ச்(\s|$)/g, '$1 கிலோ$2')
          .replace(/(\d+)\s*கு$/g, '$1 கிராம்')
          .replace(/(\d+)\s*ச்$/g, '$1 கிலோ');

        onVoiceResultRef.current?.(text);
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

  // Simple Thanglish to Tamil mapping for search
  const thanglishMap = {
    'vella': 'வெள்ளை', 'olunthu': 'உளுந்து', 'arisi': 'அரிசி',
    'paruppu': 'பருப்பு', 'uppu': 'உப்பு', 'milagai': 'மிளகாய்',
    'thool': 'தூள்', 'manjal': 'மஞ்சள்', 'kadugu': 'கடுகு',
    'seeragam': 'சீரகம்', 'milagu': 'மிளகு', 'thakkali': 'தக்காளி',
    'vengayam': 'வெங்காயம்', 'poondu': 'பூண்டு', 'inchi': 'இஞ்சி',
    'paal': 'பால்', 'nei': 'நெய்', 'sugar': 'சர்க்கரை',
    'salt': 'உப்பு', 'rice': 'அரிசி', 'oil': 'எண்ணெய்',
  };

  // Helper to normalize and translate a query (Thanglish -> Tamil)
  const localNormalizeQuery = (text) => {
    let q = text.toLowerCase().trim();
    for (const [eng, tam] of Object.entries(thanglishMap)) {
      if (q.includes(eng)) {
        q = q.replace(eng, tam);
      }
    }
    return q;
  };

  const loadProducts = async () => {
    const data = await db.getProducts();
    const sorted = data.sort((a, b) => b.name.length - a.name.length);
    masterProductsRef.current = sorted;
    setMasterProducts(sorted);
    return sorted;
  };

  // Live typing search suggestions logic
  const performSearch = (val) => {
    if (val.trim().length === 0) {
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    // Try to parse quantity/unit from the search string to update UI
    const { quantity, unit, product: searchName } = parseInput(val);
    if (quantity !== null && quantity !== 1) {
      setManualQty(quantity);
    }

    const rawQ = val.toLowerCase().trim();
    const q = localNormalizeQuery(searchName || val);
    const qWords = q.split(/\s+/).filter(w => w.length > 0);
    const rawWords = rawQ.split(/\s+/).filter(w => w.length > 0);

    const suggestions = masterProducts.filter(p => {
      const name = p.name.toLowerCase();

      // Strict contains
      if (name.includes(rawQ) || name.includes(q)) return true;
      if (p.barcode && p.barcode.includes(rawQ)) return true;

      // Check English part in brackets e.g. (Aachi Chicken Masala)
      const bracketMatch = p.name.match(/\(([^)]+)\)/);
      if (bracketMatch) {
        const engPart = bracketMatch[1].toLowerCase();
        if (engPart.includes(rawQ)) return true;
        if (rawWords.length > 0 && rawWords.every(w => engPart.includes(w))) return true;
      }

      // Check Tamil part (before brackets)
      const tamilPart = p.name.split('(')[0].toLowerCase();
      if (tamilPart.includes(q)) return true;
      if (qWords.length > 0 && qWords.every(w => tamilPart.includes(w))) return true;

      // Fuzzy: All query words present in name in any order
      if (rawWords.length > 0 && rawWords.every(w => name.includes(w))) return true;
      if (qWords.length > 0 && qWords.every(w => name.includes(w))) return true;

      return false;
    }).sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      
      // Exact Match
      const aExact = aName === rawQ || aName === q;
      const bExact = bName === rawQ || bName === q;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      // Starts With
      const aStarts = aName.startsWith(rawQ) || aName.startsWith(q);
      const bStarts = bName.startsWith(rawQ) || bName.startsWith(q);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;

      return 0;
    }).slice(0, 8);
    setSearchSuggestions(suggestions);
    setShowSuggestions(true);
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    performSearch(val);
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
    const items = splitMultipleItems(text);
    const products = masterProductsRef.current;

    items.forEach(itemText => {
      const { quantity, unit, product: searchName } = parseInput(itemText);
      const baseQuery = (searchName || itemText).toLowerCase().trim();
      if (!baseQuery) return;

      // Skip if query is just a number - prevents false matches like "2" -> "RUSK(2+1)"
      if (/^\d+(\.\d+)?$/.test(baseQuery)) return;
      // Skip if query is too short (less than 2 real chars)
      const realChars = baseQuery.replace(/[\d\s.,]/g, '');
      if (realChars.length < 2) return;

      const query = normalizeQuery(baseQuery);
      const isEnglishQuery = /^[a-zA-Z0-9\s.,-]+$/.test(query);

      const findMatch = (pattern, isStrict = false) => {
        if (!pattern) return null;
        const normPattern = normalizeForMatch(pattern);
        const patternWords = pattern.split(/\s+/).filter(w => w.length > 0);
        
        // Require minimum pattern length for non-strict matching
        if (!isStrict && normPattern.length < 3) return null;
        
        return products.find(p => {
          const normName = normalizeForMatch(p.name);
          const nameLower = p.name.toLowerCase();
          
          let matchableName = normName;
          let matchableRaw = nameLower;
          
          if (isEnglishQuery) {
            const bracketMatch = p.name.match(/\(([^)]+)\)/);
            if (bracketMatch) {
              matchableName = normalizeForMatch(bracketMatch[1]);
              matchableRaw = bracketMatch[1].toLowerCase();
            }
          }

          if (isStrict) {
            return matchableName === normPattern || normName === normPattern;
          } else {
            // Whole word match (strict boundary check)
            if (isWholeWordMatch(nameLower, pattern) || isWholeWordMatch(matchableRaw, pattern)) return true;
            
            // Order-independent matching only if 2+ meaningful words
            if (patternWords.length >= 2 && patternWords.every(w => w.length >= 2)) {
               // Check if all words in query are present in product name
               return patternWords.every(w => nameLower.includes(w.toLowerCase()) || normName.includes(normalizeForMatch(w)));
            }
            return false;
          }
        });
      };

      // 1. Exact or Whole Word Match
      let matched = findMatch(query, true) || findMatch(query, false);

      // 2. Specific Packet/Weight Match as fallback - handles cases like "50g" 
      if (!matched && (unit === 'g' || unit === 'ml' || unit === 'kg' || unit === 'liter')) {
        const weightQuery = `${quantity}${unit}`;
        const combinedQuery = `${query} ${weightQuery}`;
        matched = findMatch(combinedQuery, true) || findMatch(combinedQuery, false);
      }

      // 3. Fuzzy Fallback — only for queries with enough substance (5+ chars)
      if (!matched && realChars.length >= 5) {
        const normQuery = normalizeForMatch(query);
        matched = products.find(p => {
          const normName = normalizeForMatch(p.name);
          return normName.includes(normQuery) || (isEnglishQuery && p.name.toLowerCase().includes(query));
        });
      }

      console.log(`Voice Match: "${itemText}" -> Qty:${quantity} Unit:${unit} Query:"${query}" -> Matched:`, matched?.name);

      if (matched) {
        let finalQty = quantity;
        if (unit === 'g' || unit === 'ml') finalQty = quantity / 1000;
        addItemToInvoice(matched, finalQty);
      } else {
        setNewProduct({ name: searchName || itemText, price: '' });
        setShowModal(true);
      }
    });
  };
  processVoiceRef.current = processVoiceCommand;

  const toggleListen = (target = 'billing') => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      listeningTargetRef.current = target;
      setListeningTarget(target);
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

    const items = splitMultipleItems(searchQuery);
    const products = masterProducts;

    items.forEach(itemText => {
      const { quantity, unit, product: searchName } = parseInput(itemText);
      const baseQuery = (searchName || itemText).toLowerCase().trim();
      if (!baseQuery) return;

      const query = normalizeQuery(baseQuery);

      // 1. Packet Priority Match
      let matched = null;
      if (unit === 'g' || unit === 'ml' || unit === 'pkt') {
        const packetPattern = `${quantity}${unit}`;
        
        // Prioritize exact match
        matched = products.find(p => {
          const n = p.name.toLowerCase();
          return n === query && n.includes(packetPattern);
        });

        // Prioritize whole word
        if (!matched) {
          matched = products.find(p => {
            const n = p.name.toLowerCase();
            const isWholeWord = isWholeWordMatch(n, query);
            return isWholeWord && n.includes(packetPattern);
          });
        }

        // (Broad fallback removed to prevent false positives)
        if (matched) {
          addItemToInvoice(matched, 1);
          return;
        }
      }

      // 2. Generic Match
      // Prioritize exact or barcode
      matched = products.find(p => p.name.toLowerCase().trim() === query || (p.barcode && p.barcode === itemText));

      // Prioritize whole word
      if (!matched) {
        matched = products.find(p => {
          const n = p.name.toLowerCase().trim();
          return isWholeWordMatch(n, query);
        });
      }

      // (Broad fallback removed to prevent false positives)
      if (matched) {
        let finalQty = quantity;
        if (unit === 'g' || unit === 'ml') finalQty = quantity / 1000;
        addItemToInvoice(matched, finalQty);
      } else {
        setNewProduct({ name: searchName || itemText, price: '' });
        setShowModal(true);
      }
    });

    setSearchQuery('');
    setSearchSuggestions([]);
    setShowSuggestions(false);
    setManualQty(1);
    searchRef.current?.focus();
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

    // Duplicate Check
    const isDuplicate = masterProducts.some(p => 
      p.name.toLowerCase().trim() === newProduct.name.toLowerCase().trim()
    );
    if (isDuplicate) {
      alert(`Product "${newProduct.name.trim()}" already exists! Please search and add it.`);
      return;
    }

    const saved = await db.addProduct({
      name: newProduct.name,
      price: parseFloat(newProduct.price) || 0,
      barcode: '',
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
    return sum + (item.product.price * item.quantity);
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
    <div style={{ padding: '2rem' }}>
      {/* Header */}
      <header className="no-print" style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 className="header-title">Billing Dashboard</h2>
          <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0' }}>Voice-enabled smart billing system</p>
        </div>
        <button onClick={handleCheckout} className="btn-primary">Checkout &amp; Print</button>
      </header>

      <div className="billing-layout">
        {/* Left Side: Controls */}
        <div className="billing-sidebar no-print">
          {/* ── Voice Input ────────────────────────────────────────────────── */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: isListening ? 'rgba(99,102,241,0.1)' : 'var(--bg-secondary)', border: isListening ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Voice Entry</h3>
              {/* Language Toggle */}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  onClick={() => setVoiceLang('ta-IN')}
                  className={voiceLang === 'ta-IN' ? 'btn-primary' : 'btn-secondary'}
                  style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                >
                  தமிழ்
                </button>
                <button
                  onClick={() => setVoiceLang('en-IN')}
                  className={voiceLang === 'en-IN' ? 'btn-primary' : 'btn-secondary'}
                  style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                >
                  English
                </button>
              </div>
            </div>

            <button
              onClick={toggleListen}
              className={isListening ? 'btn-danger' : 'btn-primary'}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              {isListening ? '🔴 Stop Listening' : '🎙️ Start Voice Input'}
            </button>
            <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '0.9rem' }}>
              {transcript
                ? `"${transcript}"`
                : voiceLang === 'ta-IN'
                  ? "எ.கா: '1 கிலோ வெள்ளை உளுந்து'"
                  : "e.g. '2 kg rice' or '500g sugar'"
              }
            </div>
          </div>

          {/* ── Typing Search ──────────────────────────────────────────────── */}
          <div className="card">
            <h3 style={{ marginTop: 0, marginBottom: '1rem', color: 'var(--text-primary)', fontSize: '1.1rem' }}>Manual Entry</h3>
            <form onSubmit={handleManualAdd} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ position: 'relative' }}>
                <label>Product Name / Barcode</label>
                <div style={{ position: 'relative' }}>
                  <input
                    ref={searchRef}
                    className="input"
                    value={searchQuery}
                    onChange={handleSearchChange}
                    onFocus={() => searchQuery && setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                    placeholder="Search product or scan..."
                    autoComplete="off"
                    style={{ paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => toggleListen('manual')}
                    style={{
                      position: 'absolute',
                      right: '0.5rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '1.2rem',
                      color: listeningTarget === 'manual' && isListening ? 'var(--accent-red)' : 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title="Voice Search"
                  >
                    {listeningTarget === 'manual' && isListening ? '🛑' : '🎙️'}
                  </button>
                </div>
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
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{p.name}</span>
                          {tamilToEnglishMap[p.name] && <span style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>({tamilToEnglishMap[p.name]})</span>}
                        </div>
                        <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>₹{p.price.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <label>Quantity</label>
                  <input
                    className="input"
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={manualQty}
                    onChange={e => setManualQty(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn-success" style={{ alignSelf: 'flex-end', height: '42px' }}>Add Item ➕</button>
              </div>
            </form>
          </div>

          {/* ── Totals Quick View ── */}
          <div className="card" style={{ marginTop: 'auto', border: '1px solid var(--accent-primary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Items:</span>
              <span style={{ fontWeight: 600 }}>{invoiceItems.length}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.25rem', fontWeight: 700 }}>
              <span style={{ color: 'var(--text-primary)' }}>Total:</span>
              <span style={{ color: 'var(--success)' }}>₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Right Side: Invoice View */}
        <div className="billing-main">
          {/* ── Invoice Table ─────────────────────────────────────────────── */}
          <div className="card invoice-card" style={{ padding: '2rem', background: '#fff', color: '#000', minHeight: '100%' }}>
            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 700, color: '#111' }}>ANNAMALAI MALIGAI </h1>
              <p style={{ margin: '0.2rem 0', color: '#555', fontSize: '0.9rem' }}>Ph: +91 9944009490</p>
              <hr style={{ margin: '1rem 0', borderColor: '#eee' }} />
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '2rem', color: '#000' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #ddd', textAlign: 'left' }}>
                  <th style={{ padding: '0.75rem 0', width: '35%' }}>Item Name</th>
                  <th style={{ padding: '0.75rem 0', textAlign: 'center', width: '15%' }}>Qty</th>
                  <th style={{ padding: '0.75rem 0', textAlign: 'right' }}>Rate</th>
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
                    const total = item.product.price * item.quantity;
                    return (
                      <tr key={item.id} style={{ borderBottom: '1px solid #eee' }}>
                        <td style={{ padding: '0.75rem 0', fontWeight: 500 }}>
                          {item.product.name}
                          {tamilToEnglishMap[item.product.name] && (
                            <span style={{ fontSize: '0.85rem', color: '#666', marginLeft: '0.5rem', fontWeight: 400 }}>
                              ({tamilToEnglishMap[item.product.name]})
                            </span>
                          )}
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
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    className="input"
                    value={newProduct.name}
                    onChange={e => setNewProduct(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. White Gram 1kg"
                    required
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={() => toggleListen('newProduct')}
                    className={isListening && listeningTarget === 'newProduct' ? 'btn-danger' : 'btn-secondary'}
                    style={{ padding: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', minWidth: '42px' }}
                    title="Voice Input"
                  >
                    {isListening && listeningTarget === 'newProduct' ? '🛑' : '🎙️'}
                  </button>
                </div>
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label>Price (₹)</label>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    value={newProduct.price}
                    onChange={e => setNewProduct(p => ({ ...p, price: e.target.value }))}
                    placeholder="0.00"
                    required
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={() => toggleListen('newProductPrice')}
                    className={isListening && listeningTarget === 'newProductPrice' ? 'btn-danger' : 'btn-secondary'}
                    style={{ padding: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', minWidth: '42px' }}
                    title="Voice Price Input"
                  >
                    {isListening && listeningTarget === 'newProductPrice' ? '🛑' : '🎙️'}
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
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
