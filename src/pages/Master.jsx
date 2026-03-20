import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import * as XLSX from 'xlsx';
import Fuse from 'fuse.js';
import { normalizeQuery, fuzzyMatch, parseInput } from '../utils/parser';

// Brand & Item Mappings for Auto-Tamil Transformation
const BRAND_MAP = {
  'AACHI': 'ஆச்சி', 'SAKTHI': 'சக்தி', 'AASHIRVAAD': 'ஆசீர்வாத்', 'COLGATE': 'கோல்கேட்',
  'PANTENE': 'பேன்டீன்', 'AJAY': 'அஜய்', 'ALAMU': 'அலமு', 'AGNI': 'அக்னி', 'ABHISHAKA': 'அபிஷேகா',
  'TATA': 'டாடா', 'SURF EXCEL': 'சர்ப் எக்செல்', 'HORLICKS': 'ஹார்லிக்ஸ்', 'BOOST': 'பூஸ்ட்',
  'BRU': 'புரூ', 'SUNRISE': 'சன்ரைஸ்', 'TAJ MAHAL': 'தாஜ் மஹால்', '3 ROSES': '3 ரோஸஸ்'
};

const ITEM_MAP = {
  'CHICKEN MASALA': 'சிக்கன் மசாலா', 'MUTTON MASALA': 'மட்டன் மசாலா',
  'SAMBAR POWDER': 'சாம்பார் பொடி', 'BIRYANI MASALA': 'பிரியாணி மசாலா',
  'GARAM MASALA': 'கரம் மசாலா', 'CHICKEN 65': 'சிக்கன் 65',
  'KULAMBU THULL': 'குழம்பு தூள்', 'ATTA': 'ஆட்டா', 'SHAMPOO': 'ஷாம்பு',
  'GINGELLY OIL': 'நல்லெண்ணெய்', 'GROUNDNUT OIL': 'கடலை எண்ணெய்',
  'ACID': 'ஆசிட்', 'PRESH': 'பிரஷ்', 'AJINAMOTO': 'அஜினமோட்டோ',
  'VANASPATI': 'வனஸ்பதி', 'THUVARAM PARUPPU': 'துவரம் பருப்பு',
  'PAPER ROLL': 'பேப்பர் ரோல்', 'CANDY': 'கேண்டி', 'TARMARIND POWDER': 'புளி பொடி',
  'KESARI POWDER': 'கேசரி பவுடர்', 'SALT': 'உப்பு', 'PODI': 'பொடி',
  'SOAP': 'சோப்பு', 'DISH WASH': 'டிஷ் வாஷ்', 'DETERGENT': 'டிடர்ஜென்ட்',
  'TOOTHPASTE': 'டூத்பேஸ்ட்', 'TOOTHBRUSH': 'டூத்பிரஷ்', 'PICKLE': 'ஊறுகாய்'
};

const formatImportedName = (rawName) => {
  let name = rawName.toUpperCase().trim();
  let weight = '';
  
  // Extract Weight/Price Suffix (e.g. -12RS, -50GMS, 1KG, 500G, 1PCS, 1PKT)
  const weightRegex = /[- ](\d+\s*(GMS|G|KG|KGS|ML|MLT|LTR|L|PCS|SAR|RS|SARM|SET|PCS|PKT|PACKET))$/i;
  const match = name.match(weightRegex);
  if (match) {
    weight = match[1];
    name = name.replace(weightRegex, '').trim();
  }

  // Handle embedded weights like "THUVARAM PARUPPU 1KG"
  const innerWeightRegex = /(\d+\s*(KG|G|ML|L|LTR))$/i;
  const matchInner = name.match(innerWeightRegex);
  if (matchInner && !weight) {
    weight = matchInner[1];
    name = name.replace(innerWeightRegex, '').trim();
  }

  // Translation
  let tamilBrand = '';
  for (const [en, ta] of Object.entries(BRAND_MAP)) {
    if (name.includes(en)) {
      tamilBrand = ta;
      name = name.replace(en, '').trim();
      break;
    }
  }

  let tamilItem = '';
  for (const [en, ta] of Object.entries(ITEM_MAP)) {
    if (name.includes(en)) {
      tamilItem = ta;
      name = name.replace(en, '').trim();
      break;
    }
  }

  // Combine
  const UNIT_CONV = {
    'GMS': 'கிராம்', 'G': 'கிராம்', 'GRAMS': 'கிராம்',
    'KG': 'கிலோ', 'KGS': 'கிலோ', 'KILO': 'கிலோ',
    'ML': 'மி.லி', 'MLT': 'மி.லி', 'LTR': 'லிட்டர்', 'L': 'லிட்டர்',
    'PCS': 'பீஸ்', 'PKT': 'பாக்கெட்', 'PACKET': 'பாக்கெட்', 'RS': 'ரூபாய்'
  };

  let tamilWeight = weight.toUpperCase();
  for (const [en, ta] of Object.entries(UNIT_CONV)) {
    const reg = new RegExp(`(\\d+)\\s*${en}$`, 'i');
    if (tamilWeight.match(reg)) {
      tamilWeight = tamilWeight.replace(reg, `$1 ${ta}`);
      break;
    }
  }

  const tamilPart = [tamilBrand, tamilItem, name].filter(Boolean).join(' ');
  const englishPart = rawName.replace(/[- ]\d+.*$/, '').trim();
  
  return `${tamilPart} ${tamilWeight} (${englishPart} ${weight})`.trim().replace(/\s+/g, ' ');
};

const emptyForm = { name: '', price: '', barcode: '' };

export default function Master() {
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null); // null = adding new, id = editing
  const [searchFilter, setSearchFilter] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState(null); // 'search', 'name', 'priceUpdateSearch', 'priceUpdateValue'
  const [priceUpdateTarget, setPriceUpdateTarget] = useState(null); // The product being updated
  const recognitionRef = useRef(null);
  const listeningTargetRef = useRef(null);

  // Unified voice result handler to avoid stale closures
  const onVoiceResult = (text) => {
    const target = listeningTargetRef.current;
    if (target === 'search') {
      setSearchFilter(text);
    } else if (target === 'name') {
      setFormData(prev => ({ ...prev, name: text }));
    } else if (target === 'priceUpdateSearch') {
      handleVoicePriceSearch(text);
    } else if (target === 'priceUpdateValue' || target === 'price') {
      handleVoicePriceUpdate(text);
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
    
    // Duplicate Check
    const isDuplicate = products.some(p => 
      p.id !== editingId && 
      p.name.toLowerCase().trim() === formData.name.toLowerCase().trim()
    );
    if (isDuplicate) {
      alert(`Product "${formData.name.trim()}" already exists in Master!`);
      return;
    }

    if (editingId) {
      await db.updateProduct(editingId, {
        name: formData.name,
        price: parseFloat(formData.price) || 0,
        barcode: formData.barcode,
      });
      setEditingId(null);
    } else {
      await db.addProduct({
        name: formData.name,
        price: parseFloat(formData.price) || 0,
        barcode: formData.barcode,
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

  const handleVoicePriceSearch = (text) => {
    const q = text.toLowerCase().trim();
    const matched = products.find(p => p.name.toLowerCase().includes(q));
    if (matched) {
      setPriceUpdateTarget(matched);
      // Explicitly set target and wait for current session to end if any
      setListeningTarget('priceUpdateValue');
      listeningTargetRef.current = 'priceUpdateValue';

      // Delay start to ensure the 'search' session has fully stopped
      setTimeout(() => {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.start();
          } catch (e) {
            // Already started or busy, ignore
          }
        }
      }, 1000);
    } else {
      alert(`Product "${text}" not found.`);
    }
  };

  const handleVoicePriceUpdate = async (text) => {
    const val = text.replace(/[^0-9.]/g, '');
    const newPrice = parseFloat(val);
    if (!isNaN(newPrice)) {
      if (priceUpdateTarget) {
        await db.updateProduct(priceUpdateTarget.id, { price: newPrice });
        alert(`Updated ${priceUpdateTarget.name} price to ₹${newPrice}`);
        setPriceUpdateTarget(null);
        setListeningTarget(null);
        loadProducts();
      } else {
        setFormData(prev => ({ ...prev, price: String(newPrice) }));
      }
    } else {
      alert(`Invalid price: "${text}"`);
    }
  };

  const handleImportExcel = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws, { header: 1 });

      let addedCount = 0;
      let skippedCount = 0;

      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        if (row.length < 2) continue;

        const rawName = String(row[0] || '').trim();
        const price = parseFloat(row[1]) || 0;

        if (!rawName) continue;

        const formattedName = formatImportedName(rawName);

        // Check for duplicates
        const isDuplicate = products.some(p => p.name.toLowerCase().trim() === formattedName.toLowerCase().trim());
        if (isDuplicate) {
          skippedCount++;
          continue;
        }

        await db.addProduct({
          name: formattedName,
          price: price,
          barcode: '',
        });
        addedCount++;
      }

      alert(`Import Complete!\nAdded: ${addedCount}\nSkipped: ${skippedCount} duplicates.`);
      loadProducts();
      e.target.value = null; // Reset input
    };
    reader.readAsBinaryString(file);
  };

  const downloadTemplate = () => {
    const csvContent = "data:text/csv;charset=utf-8,Product Name,Price\nAACHI BIRYANI MASALA-12RS,12.00\nAASHIRVAAD ATTA-1KGS,329.00\n";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "product_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredProducts = products.filter(p => {
    const q = searchFilter.toLowerCase().trim();
    if (!q) return true;
    
    // Check barcode/QR first
    if (p.barcode && p.barcode.includes(q)) return true;
    
    const name = p.name.toLowerCase();
    const qWords = q.split(/\s+/).filter(w => w.length > 0);
    
    // Fuzzy check: All query words present in any order
    if (qWords.length > 0 && qWords.every(word => name.includes(word))) return true;

    // Check individual parts (Tamil and English)
    const bracketMatch = p.name.match(/\(([^)]+)\)/);
    if (bracketMatch) {
      const englishPart = bracketMatch[1].toLowerCase();
      if (englishPart.includes(q)) return true;
      if (qWords.length > 0 && qWords.every(word => englishPart.includes(word))) return true;
    }
    
    // Check Tamil part (before brackets)
    const tamilPart = p.name.split('(')[0].toLowerCase();
    if (tamilPart.includes(q)) return true;
    if (qWords.length > 0 && qWords.every(word => tamilPart.includes(word))) return true;

    return false;
  });

  return (
    <div style={{ padding: '2rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <header style={{ marginBottom: '2rem', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h2 className="header-title">Product Master</h2>
            <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0' }}>Manage store inventory and prices</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
            <button
              onClick={() => toggleVoice('priceUpdateSearch')}
              className={listeningTarget?.startsWith('priceUpdate') ? 'btn-danger' : 'btn-primary'}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem' }}
            >
              {listeningTarget?.startsWith('priceUpdate') ? '🛑 Stop Update' : '🎙️ Voice Price Update'}
            </button>
            {priceUpdateTarget && (
              <div style={{
                background: 'rgba(99,102,241,0.1)', border: '1px solid var(--accent-primary)',
                padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.9rem', color: 'var(--text-primary)'
              }}>
                Updating: <strong>{priceUpdateTarget.name}</strong> <br />
                Current Price: <strong>₹{priceUpdateTarget.price}</strong> <br />
                <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="number"
                    className="input"
                    style={{ width: '100px', margin: 0, padding: '0.3rem' }}
                    placeholder="New Price"
                    autoFocus
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        handleVoicePriceUpdate(e.target.value);
                        e.target.value = '';
                        setPriceUpdateTarget(null);
                      }
                    }}
                  />
                  <button
                    onClick={() => setPriceUpdateTarget(null)}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}
                  >
                    ✕
                  </button>
                </div>
                {listeningTarget === 'priceUpdateValue' && isListening && (
                  <div style={{ color: 'var(--accent-primary)', fontWeight: 600, marginTop: '0.3rem' }}>
                    🎤 Speak new price now...
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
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
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  placeholder="0.00"
                  required
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  onClick={() => toggleVoice('price')}
                  style={{
                    padding: '0.6rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: listeningTarget === 'price' ? 'var(--accent-red)' : 'var(--bg-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s',
                    minWidth: '42px'
                  }}
                  title="Voice Price Input"
                >
                  {listeningTarget === 'price' ? '🛑' : '🎙️'}
                </button>
              </div>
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
            {/* GST Fields Removed */}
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
                style={{ width: '150px', margin: 0 }}
                placeholder="🔍 Search..."
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
              />
              <button onClick={downloadTemplate} style={{ background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', padding: '0.4rem 0.8rem', borderRadius: '6px', fontSize: '0.8rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Template 📥
              </button>
              <div style={{ position: 'relative' }}>
                <button className="btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                  Import 📤
                </button>
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleImportExcel}
                  style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0, cursor: 'pointer' }}
                />
              </div>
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
