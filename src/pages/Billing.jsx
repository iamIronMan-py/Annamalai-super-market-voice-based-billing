import { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';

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

const tamilNumbers = {
  'ஒரு': 1, 'ஒன்னு': 1, 'ரெண்டு': 2, 'இரண்டு': 2,
  'மூன்று': 3, 'மூணு': 3, 'நான்கு': 4, 'நாலு': 4,
  'ஐந்து': 5, 'ஐஞ்சு': 5, 'அஞ்சு': 5, 'ஒன்றரை': 1.5, 'ஒன்னரை': 1.5,
  'ஒன்': 1, 'டூ': 2, 'த்ரீ': 3, 'ஃபோர்': 4, 'ஃபைவ்': 5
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
  'பாக்கெட்': 'pkt', 'பாக்கட்': 'pkt', 'பாக்கெட்ஸ்': 'pkt',
  'பீஸ்': 'pcs', 'பீஸஸ்': 'pcs', 'எண்': 'pcs',
  // English
  'kg': 'kg', 'kgs': 'kg', 'kilo': 'kg', 'kilogram': 'kg', 'kilograms': 'kg',
  'g': 'g', 'gram': 'g', 'grams': 'g',
  'liter': 'liter', 'litre': 'liter', 'liters': 'liter', 'litres': 'liter', 'l': 'liter',
  'ml': 'ml', 'milliliter': 'ml', 'millilitre': 'ml',
  'pcs': 'pcs', 'piece': 'pcs', 'pieces': 'pcs', 'nos': 'pcs', 'number': 'pcs',
  'packet': 'pkt', 'pack': 'pkt', 'pkt': 'pkt',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function isWholeWordMatch(text, query) {
  if (!text || !query) return false;
  let index = text.indexOf(query);
  while (index !== -1) {
    const before = index === 0 || !/[a-zA-Z0-9\u0B80-\u0BFF]/.test(text[index - 1]);
    const after = index + query.length === text.length || !/[a-zA-Z0-9\u0B80-\u0BFF]/.test(text[index + query.length]);
    if (before && after) return true;
    index = text.indexOf(query, index + 1);
  }
  return false;
}

function normalizeForMatch(str) {
  if (!str) return '';
  let s = str.toLowerCase().trim();
  // Normalize units to common English short forms for matching
  const unitNorms = [
    { regex: /(கிராம்|gms|grams|gram)/g, val: 'g' },
    { regex: /(கிலோ|kgs|kilo|kilograms|kg)/g, val: 'kg' },
    { regex: /(மி\.லி|milli|mi\s*li|mlt|ml)/g, val: 'ml' },
    { regex: /(லிட்டர்|litres|liter|l)/g, val: 'l' },
    { regex: /(பீஸ்|pcs|piece|pieces)/g, val: 'pcs' },
    { regex: /(பாக்கெட்|pkt|packet)/g, val: 'pkt' },
    { regex: /(ரூபாய்|ரூ|rs)/g, val: 'rs' }
  ];
  unitNorms.forEach(n => {
    s = s.replace(n.regex, n.val);
  });
  // Standardize spacing around numbers and units (e.g. "100 g" -> "100g")
  s = s.replace(/(\d+)\s*([a-z]+)/g, '$1$2').replace(/\s+/g, ' ');
  return s;
}

// Simple Thanglish to Tamil mapping for search
const thanglishMap = {
  'vella': 'வெள்ளை',
  'olunthu': 'உளுந்து',
  'arisi': 'அரிசி',
  'paruppu': 'பருப்பு',
  'uppu': 'உப்பு',
  'milagai': 'மிளகாய்',
  'thool': 'தூள்',
  'manjal': 'மஞ்சள்',
  'kadugu': 'கடுகு',
  'seeragam': 'சீரகம்',
  'milagu': 'மிளகு',
  'thakkali': 'தக்காளி',
  'vengayam': 'வெங்காயம்',
  'poondu': 'பூண்டு',
  'inchi': 'இஞ்சி',
  'paal': 'பால்',
  'nei': 'நெய்',
};

// ─── Parser ───────────────────────────────────────────────────────────────────
// Helper to split a long voice command into multiple item strings
function splitMultipleItems(text) {
  // Common units that act as delimiters
  const units = ['கிலோ', 'கிராம்', 'லிட்டர்', 'எம்எல்', 'பாக்கெட்', 'பாக்கட்', 'பீஸ்', 'எண்', 'kg', 'kgs', 'gram', 'grams', 'liter', 'liters', 'litre', 'litres', 'ml', 'pcs', 'nos', 'packet', 'pkt', 'piece', 'pieces'];

  // Find all unit occurrences
  const words = text.toLowerCase().split(/\s+/);
  const segments = [];
  let currentSegment = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    currentSegment.push(word);

    // Check if word is a unit or contains a unit-suffix (e.g. "100g")
    const isUnit = units.includes(word) || /^\d+(g|kg|ml|l)$/.test(word);

    if (isUnit) {
      // Look ahead: if next word is NOT a unit/number, this is likely the end of the item
      const nextWord = words[i + 1];
      const isNumberWord = tamilNumbers[nextWord] || fractionWords[nextWord];
      const isNextNotNoise = nextWord &&
        !units.includes(nextWord) &&
        !/^\d+/.test(nextWord) &&
        !isNumberWord;

      if (isNextNotNoise || i === words.length - 1) {
        segments.push(currentSegment.join(' '));
        currentSegment = [];
      }
    }
  }

  // Handle any leftover words if no units were found
  if (currentSegment.length > 0) {
    segments.push(currentSegment.join(' '));
  }

  return segments.length > 0 ? segments : [text];
}

function parseInput(text) {
  // Phonetic suffixes to ignore (common voice input artifacts when used as stand-alone words)
  const phoneticSuffixes = ['ச்', 'க்', 'ப்', 'த்', 'இச்', 'இச்ச்', 'ஆ', 'ஏ', 'ich', 'ichi', 's', 'z'];

  let quantity = null;
  let unit = 'kg';
  let normalizedText = text
    .toLowerCase()
    .replace(/₹/g, ' ரூபாய் ')
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const packetSizes = ['1', '5', '10', '12', '20', '25', '50', '100', '200', '250', '500', '750'];
  const isKiloCase = normalizedText.includes('கிலோ') || normalizedText.includes('kg') || normalizedText.includes('kilo');
  const isRateCase = normalizedText.includes('ரூபாய்') || normalizedText.includes('ரூ') || normalizedText.includes('rs');

  // 1. Identify if it's a count-based input (pkt, pcs)
  const countBasedKeywords = ['பாக்கெட்', 'பாக்கட்', 'பாக்கெட்ஸ்', 'packet', 'pkt', 'pack', 'பீஸ்', 'பீஸஸ்', 'pcs', 'piece', 'pieces', 'nos', 'number', 'எண்'];
  const isCountBased = countBasedKeywords.some(k => normalizedText.includes(k));

  const words = normalizedText.split(/\s+/);
  let sizeFound = null;

  // 2. Pre-check for packet sizes or rates (50, 100, 250, 10, 12, etc.)
  if (!isKiloCase) {
    // Check for rate indicators explicitly: (\d+) ரூபாய் or ரூபாய் (\d+)
    const rateMatchSuffix = normalizedText.match(/(\d+)\s*(ரூபாய்|ரூ|rs)/);
    const rateMatchPrefix = normalizedText.match(/(ரூபாய்|ரூ|rs)\s*(\d+)/);
    if (rateMatchSuffix) {
      sizeFound = rateMatchSuffix[1];
    } else if (rateMatchPrefix) {
      sizeFound = rateMatchPrefix[2];
    } else {
      for (const word of words) {
        if (packetSizes.includes(word)) {
          sizeFound = word;
          break;
        }
      }
    }
  }

  // 3. Extract Quantity and Unit
  if (isCountBased) {
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (unitMap[w] === 'pkt' || unitMap[w] === 'pcs') {
        unit = unitMap[w];
        // Look for a number that is NOT the sizeFound
        const prev = words[i - 1];
        const next = words[i + 1];
        const prevVal = prev && (tamilNumbers[prev] || (/^\d+$/.test(prev) ? parseFloat(prev) : null));
        const nextVal = next && (tamilNumbers[next] || (/^\d+$/.test(next) ? parseFloat(next) : null));

        if (prevVal && String(prevVal) !== sizeFound) {
          quantity = prevVal;
        } else if (nextVal && String(nextVal) !== sizeFound) {
          quantity = nextVal;
        } else if (prevVal || nextVal) {
          // If only the size number is found near "packet", use it as quantity ONLY if no other number exists
          // But user said 100 means 100g, so quantity should be 1
          quantity = 1;
        }
      }
    }
  }

  // 4. Identify Quantity
  const numberWords = words.map((w, i) => ({
    val: tamilNumbers[w] || (/^\d+(\.\d+)?/.test(w) ? parseFloat(w) : null),
    index: i,
    word: w
  })).filter(n => n.val !== null);

  if (numberWords.length > 0) {
    // A number is a quantity if it's:
    // 1. At the very start or very end
    // 2. Nearest to "packet"/"pcs"/"kg"
    // 3. Not in our protected list (unless it's the only number)
    const protectedNumbers = ['65', '7', '5', '3'];

    const quantityCandidate = numberWords.find(n => {
      if (String(n.val) === sizeFound) return false;
      
      // If it's a protected number, only take it if it's at a very clear quantity position (start/end)
      // AND it's not the only number (if only number is 65, it's likely part of the name, default quantity=1)
      if (protectedNumbers.includes(String(n.val))) {
        return false; 
      }
      
      const isAtBoundary = n.index === 0 || n.index === words.length - 1;
      const isNearUnit = (words[n.index + 1] && unitMap[words[n.index + 1]]) || 
                         (words[n.index - 1] && unitMap[words[n.index - 1]]);
      return isAtBoundary || isNearUnit;
    });

    if (quantityCandidate) {
      quantity = quantityCandidate.val;
    } else {
      // Final desperation: if only ONE number exists and it's not sizeFound and not 65
      if (numberWords.length === 1 && String(numberWords[0].val) !== sizeFound && !protectedNumbers.includes(String(numberWords[0].val))) {
        quantity = numberWords[0].val;
      }
    }
  }

  // Handle pocket weight formats like "100g", "200ml" in the product name
  if (quantity === null) {
    const packetMatch = normalizedText.match(/(\d+)\s*(g|ml|kg|l)\b/);
    if (packetMatch) {
      const val = parseFloat(packetMatch[1]);
      if (!isKiloCase && packetSizes.includes(String(val))) {
        quantity = 1;
        unit = 'pkt';
      } else {
        quantity = val;
        unit = unitMap[packetMatch[2]] || packetMatch[2];
      }
    }
  }

  // Handle fraction words
  for (const [word, val] of Object.entries(fractionWords)) {
    if (normalizedText.includes(word)) {
      quantity = (quantity || 1) * val;
      break;
    }
  }

  if (quantity === null) quantity = 1;
  if ((sizeFound || isRateCase) && !isKiloCase) unit = 'pkt';

  // 5. Build Product Name (Clean noise)
  const cleanedWords = [];
  let unitIdentified = false;
  let quantityIdentified = false;

  for (const word of words) {
    const isUnit = unitMap[word];
    const val = tamilNumbers[word] || (/^\d+(\.\d+)?/.test(word) ? parseFloat(word) : null);

    // Rule: Keep sizeFound in the product name
    if (sizeFound && String(val) === sizeFound) {
      cleanedWords.push(word);
      continue;
    }

    // Rule: Keep protected numbers in the product name
    if (protectedNumbers && protectedNumbers.includes(String(val))) {
      cleanedWords.push(word);
      continue;
    }

    // Rule: Keep sizeFound in the product name
    if (sizeFound && String(val) === sizeFound) {
      cleanedWords.push(word);
      // Append 'g' if not present? Let's leave it to matching logic
      continue;
    }

    if (isUnit) {
      if (isCountBased || isKiloCase) {
        if (isUnit === unit && !unitIdentified) {
          unitIdentified = true;
          continue;
        }
      } else if (sizeFound) {
        // Keep weight units like 'gram' if it's a size case
        cleanedWords.push(word);
        continue;
      }
    }

    const isFraction = fractionWords[word];
    if (isFraction && !quantityIdentified) {
      // Check if it matches the fraction used in quantity
      // (This is simple, if any fraction is found and quantity has a decimal, skip it)
      if (quantity % 1 !== 0) {
        quantityIdentified = true;
        continue;
      }
    }

    if (val !== null && !quantityIdentified) {
      if (val === quantity) {
        quantityIdentified = true;
        continue;
      }
    }

    if (phoneticSuffixes.includes(word)) continue;

    cleanedWords.push(word);
  }

  const product = cleanedWords.join(' ').trim();
  return { quantity, unit, product };
}

// ─── Component ────────────────────────────────────────────────────────────────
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

  // Helper to normalize and translate a query (Thanglish -> Tamil)
  const normalizeQuery = (text) => {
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

    const q = normalizeQuery(searchName || val);
    const rawQ = val.toLowerCase();

    const qWords = q.split(/\s+/).filter(w => w.length > 0);
    const rawWords = rawQ.split(/\s+/).filter(w => w.length > 0);

    const suggestions = masterProducts.filter(p => {
      const name = p.name.toLowerCase();
      const normName = normalizeForMatch(p.name);
      
      // Strict contains
      if (name.includes(rawQ) || name.includes(q)) return true;
      if (p.barcode && p.barcode.includes(rawQ)) return true;

      // Fuzzy: All query words present in any order
      const allWordsPresent = qWords.length > 0 && qWords.every(w => name.includes(w) || normName.includes(w)) ||
                             (rawWords.length > 0 && rawWords.every(w => name.includes(w)));
      return allWordsPresent;
    }).sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      
      // Exact Match
      const aExact = aName === rawQ || aName === q;
      const bExact = bName === rawQ || bName === q;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      // Whole Word Start
      const aWholeWord = aName.startsWith(rawQ + ' ') || aName.startsWith(q + ' ');
      const bWholeWord = bName.startsWith(rawQ + ' ') || bName.startsWith(q + ' ');
      if (aWholeWord && !bWholeWord) return -1;
      if (!aWholeWord && bWholeWord) return 1;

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

      const query = normalizeQuery(baseQuery);
      const normQuery = normalizeForMatch(query);
      const isEnglishQuery = /^[a-zA-Z0-9\s.,-]+$/.test(query);

      const findMatch = (pattern, isStrict = false) => {
        const patternWords = pattern.split(/\s+/).filter(w => w.length > 0);
        return products.find(p => {
          const normName = normalizeForMatch(p.name);
          
          let matchableName = normName;
          if (isEnglishQuery) {
            const bracketMatch = p.name.match(/\(([^)]+)\)/);
            if (bracketMatch) {
              matchableName = normalizeForMatch(bracketMatch[1]);
            }
          }

          if (isStrict) {
            return matchableName === pattern || normName === pattern;
          } else {
            // Whole word or Fuzzy (all words present in any order)
            if (isWholeWordMatch(matchableName, pattern) || isWholeWordMatch(normName, pattern)) return true;
            
            // If and only if the pattern is long enough, try order-independent matching
            if (patternWords.length >= 2) {
               return patternWords.every(w => matchableName.includes(w) || normName.includes(w));
            }
            return false;
          }
        });
      };

      // 1. Specific Packet Match (e.g. "100g")
      let matched = null;
      if (unit === 'g' || unit === 'ml') {
        const packetPattern = normalizeForMatch(`${quantity}${unit}`);
        matched = findMatch(packetPattern, true) || findMatch(packetPattern, false);
        
        if (matched) {
          addItemToInvoice(matched, 1);
          return;
        }
      }

      // 2. Exact or Whole Word Match
      matched = findMatch(normQuery, true) || findMatch(normQuery, false);

      // 3. Fuzzy Fallback (for difficult words like Aashirvaad)
      if (!matched && query.length >= 4) {
        // Try simple includes match as a broader fallback
        matched = products.find(p => {
          const normName = normalizeForMatch(p.name);
          return normName.includes(normQuery) || (isEnglishQuery && p.name.toLowerCase().includes(query));
        });
      }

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
