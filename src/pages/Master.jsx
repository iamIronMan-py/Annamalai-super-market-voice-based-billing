import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import * as XLSX from 'xlsx';
import { 
  Plus, Search, Package, Trash2, Edit3, 
  Upload, Download, Mic, Tag, ArrowLeft, 
  Scan, CheckCircle, Smartphone, Info, 
  Filter, Database, Trash, Sparkles, X,
  FileSpreadsheet
} from 'lucide-react';

// Brand & Item Mappings for Auto-Tamil Transformation (Premium UI)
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
  
  const weightRegex = /[- ](\d+\s*(GMS|G|KG|KGS|ML|MLT|LTR|L|PCS|SAR|RS|SARM|SET|PCS|PKT|PACKET))$/i;
  const match = name.match(weightRegex);
  if (match) {
    weight = match[1];
    name = name.replace(weightRegex, '').trim();
  }

  const innerWeightRegex = /(\d+\s*(KG|G|ML|L|LTR))$/i;
  const matchInner = name.match(innerWeightRegex);
  if (matchInner && !weight) {
    weight = matchInner[1];
    name = name.replace(innerWeightRegex, '').trim();
  }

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
  const [editingId, setEditingId] = useState(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState(null);
  const [priceUpdateTarget, setPriceUpdateTarget] = useState(null);
  const recognitionRef = useRef(null);
  const listeningTargetRef = useRef(null);

  const onVoiceResult = (text) => {
    const target = listeningTargetRef.current;
    if (target === 'search') {
      setSearchFilter(text);
    } else if (target === 'name') {
      setFormData(prev => ({ ...prev, name: text }));
    } else if (target === 'priceUpdateValue' || target === 'price') {
      const val = text.replace(/[^0-9.]/g, '');
      if (val) setFormData(prev => ({ ...prev, price: val }));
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
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event) => {
        onVoiceResultRef.current?.(event.results[0][0].transcript);
      };
      recognitionRef.current = recognition;
    }
    loadProducts();
  }, []);

  const loadProducts = async () => {
    const data = await db.getProducts();
    setProducts(data);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.price) return;
    
    if (editingId) {
      await db.updateProduct(editingId, {
        ...formData,
        price: parseFloat(formData.price) || 0
      });
      setEditingId(null);
    } else {
      await db.addProduct({
        ...formData,
        price: parseFloat(formData.price) || 0
      });
    }

    setFormData(emptyForm);
    loadProducts();
  };

  const handleEdit = (p) => {
    setEditingId(p.id);
    setFormData({ name: p.name, price: String(p.price), barcode: p.barcode || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
         const name = formatImportedName(String(row[0]));
         await db.addProduct({ name, price: parseFloat(row[1]) || 0, barcode: '' });
      }
      alert('Import Complete!');
      loadProducts();
    };
    reader.readAsBinaryString(file);
  };

  const filteredProducts = products.filter(p => {
    const q = searchFilter.toLowerCase();
    return p.name.toLowerCase().includes(q) || (p.barcode && p.barcode.includes(q));
  });

  const toggleVoice = (target) => {
     listeningTargetRef.current = target;
     setListeningTarget(target);
     recognitionRef.current?.start();
  };

  return (
    <div className="master-container fade-in">
      <header className="page-header">
        <h1 className="header-title">Product & Inventory</h1>
        <p className="header-subtitle">Manage store master data and prices</p>
      </header>

      <div className="master-layout">
        {/* Form Panel */}
        <div className="form-panel">
          <div className="card glass shadow-lg">
             <div className="panel-header">
                <div className="status-badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent-primary)' }}>
                   <Database size={14} /> {editingId ? 'EDIT MODE' : 'CREATE MODE'}
                </div>
                <h2>{editingId ? 'Update Product' : 'Register New Item'}</h2>
             </div>

             <form className="master-form" onSubmit={handleSubmit}>
                <div className="form-group">
                   <label className="label">Item Name (Thanglish/Tamil Auto-detect)</label>
                   <div className="input-with-icon">
                      <Tag size={18} className="icon" />
                      <input 
                        type="text" 
                        className="input" 
                        placeholder="e.g. White Gram 1kg"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        required
                      />
                      <Mic 
                        size={20} 
                        className={`icon-end clickable ${isListening && listeningTarget === 'name' ? 'pulse text-danger' : ''}`} 
                        onClick={() => toggleVoice('name')}
                      />
                   </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="label">Retail Price (₹)</label>
                    <div className="input-with-icon">
                        <Database size={18} className="icon" />
                        <input 
                          type="number" 
                          step="0.01"
                          className="input" 
                          placeholder="0.00"
                          value={formData.price}
                          onChange={(e) => setFormData({...formData, price: e.target.value})}
                          required
                        />
                         <Mic 
                          size={20} 
                          className={`icon-end clickable ${isListening && listeningTarget === 'price' ? 'pulse text-danger' : ''}`} 
                          onClick={() => toggleVoice('price')}
                        />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="label">Barcode / QR</label>
                    <div className="input-with-icon">
                        <Scan size={18} className="icon" />
                        <input 
                          type="text" 
                          className="input" 
                          placeholder="Pulse scan..."
                          value={formData.barcode}
                          onChange={(e) => setFormData({...formData, barcode: e.target.value})}
                        />
                    </div>
                  </div>
                </div>

                <div className="form-actions">
                   <button type="submit" className="btn btn-primary full-width">
                      {editingId ? 'Update Product Data' : 'Add to Inventory'}
                   </button>
                   {editingId && (
                     <button type="button" className="btn btn-ghost full-width" onClick={() => { setEditingId(null); setFormData(emptyForm); }}>
                        Cancel Formatting
                     </button>
                   )}
                </div>
             </form>
          </div>

          <div className="card glass dashboard-stats" style={{ marginTop: '24px' }}>
              <div className="stat-item">
                 <Package size={24} className="text-accent" />
                 <div className="stat-text">
                    <span className="label">Total SKUs</span>
                    <span className="value">{products.length}</span>
                 </div>
              </div>
              <div className="stat-item">
                 <Tag size={24} className="text-success" />
                 <div className="stat-text">
                    <span className="label">In Stock</span>
                    <span className="value">Active</span>
                 </div>
              </div>
          </div>
        </div>

        {/* List Panel */}
        <div className="list-panel">
            <div className="card glass shadow-lg list-card">
              <div className="list-header">
                 <div className="input-with-icon" style={{ flex: 1, maxWidth: '400px' }}>
                    <Search size={18} className="icon" />
                    <input 
                      type="text" 
                      className="input" 
                      placeholder="Search items by name or scan..." 
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                    />
                 </div>
                 <div className="header-buttons">
                    <div className="import-btn-wrap">
                      <button className="btn btn-secondary">
                        <FileSpreadsheet size={16} /> Import Excel
                      </button>
                      <input type="file" className="file-ghost" onChange={handleImportExcel} />
                    </div>
                    <button className="btn btn-ghost" onClick={() => {
                        const csv = "Name,Price\nSample Product,10.00";
                        const blob = new Blob([csv], { type: 'text/csv' });
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'import_template.csv';
                        a.click();
                    }}>
                      <Download size={16} /> Template
                    </button>
                 </div>
              </div>

              <div className="table-responsive">
                <table className="master-table">
                  <thead>
                    <tr>
                      <th>Product Description</th>
                      <th>Price</th>
                      <th>Barcode</th>
                      <th className="t-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map(p => (
                      <tr key={p.id} className="fade-in">
                        <td>
                          <div className="p-name">{p.name}</div>
                        </td>
                        <td>
                          <div className="p-price">₹{p.price.toFixed(2)}</div>
                        </td>
                        <td>
                          <code className="p-barcode">{p.barcode || '---'}</code>
                        </td>
                        <td className="t-right">
                           <div className="action-row">
                             <button className="action-btn edit" onClick={() => handleEdit(p)}>
                               <Edit3 size={14} />
                             </button>
                             <button className="action-btn delete" onClick={() => handleDelete(p.id)}>
                               <Trash2 size={14} />
                             </button>
                           </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
        </div>
      </div>

      <style jsx>{`
        .master-container { padding: 32px; height: 100%; display: flex; flex-direction: column; }
        .master-layout { display: grid; grid-template-columns: 420px 1fr; gap: 32px; flex: 1; overflow: hidden; margin-top: 24px; }
        
        .form-panel { display: flex; flex-direction: column; }
        .panel-header { margin-bottom: 24px; }
        .panel-header h2 { margin: 12px 0 0; font-size: 1.5rem; }

        .master-form { display: flex; flex-direction: column; gap: 20px; }
        .form-actions { display: flex; flex-direction: column; gap: 12px; margin-top: 12px; }

        .dashboard-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 24px !important; }
        .stat-item { display: flex; align-items: center; gap: 16px; }
        .stat-text .label { font-size: 0.7rem; text-transform: uppercase; color: var(--text-tertiary); display: block; }
        .stat-text .value { font-size: 1.25rem; font-weight: 800; color: var(--text-primary); }

        .list-panel { display: flex; flex-direction: column; overflow: hidden; }
        .list-card { flex: 1; display: flex; flex-direction: column; padding: 0 !important; overflow: hidden; }
        .list-header { padding: 24px; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; gap: 20px; }
        
        .header-buttons { display: flex; gap: 12px; }
        .import-btn-wrap { position: relative; }
        .file-ghost { position: absolute; top: 0; left: 0; right: 0; bottom: 0; opacity: 0; cursor: pointer; }

        .table-responsive { flex: 1; overflow-y: auto; padding: 0 24px 24px; }
        .master-table { width: 100%; border-collapse: collapse; }
        .master-table th { text-align: left; padding: 16px; font-size: 0.75rem; color: var(--text-tertiary); text-transform: uppercase; border-bottom: 1px solid var(--border-color); position: sticky; top: 0; background: var(--bg-secondary); z-index: 10; }
        .master-table td { padding: 16px; border-bottom: 1px solid var(--border-color); }

        .p-name { font-weight: 600; font-size: 0.95rem; }
        .p-price { color: var(--accent-primary); font-weight: 700; font-size: 1rem; }
        .p-barcode { font-family: monospace; font-size: 0.8rem; background: var(--bg-tertiary); padding: 4px 8px; border-radius: 4px; color: var(--text-secondary); }

        .action-row { display: flex; gap: 8px; justify-content: flex-end; }
        .action-btn { width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; border: 1px solid var(--border-color); background: transparent; transition: var(--transition); }
        .action-btn.edit:hover { background: var(--accent-soft); color: var(--accent-primary); border-color: var(--accent-primary); }
        .action-btn.delete:hover { background: rgba(239, 68, 68, 0.1); color: var(--danger); border-color: var(--danger); }

        .t-right { text-align: right; }
        .full-width { width: 100%; }
        .pulse { animation: pulse 1s infinite; }
        @keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.5; } 100% { opacity: 1; } }
      `}</style>
    </div>
  );
}
