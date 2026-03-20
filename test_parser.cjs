// Quick CJS test - copy-paste the core functions to test

const tamilNumbers = {
  'ஒரு': 1, 'ஒன்னு': 1, 'ஒன்று': 1, 
  'இரண்டு': 2, 'ரெண்டு': 2, 'ரண்டு': 2,
  'மூன்று': 3, 'மூணு': 3,
  'நான்கு': 4, 'நாலு': 4,
  'ஐந்து': 5, 'ஐஞ்சு': 5, 'அஞ்சு': 5,
  'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8,
  'ஒன்பது': 9, 'பத்து': 10,
  'ஒன்னரை': 1.5, 'ஒன்றரை': 1.5
};

const fractionWords = {
  'அரை': 0.5, 'ஹாஃப்': 0.5, 'half': 0.5,
  'கால்': 0.25, 'quarter': 0.25,
  'முக்கால்': 0.75
};

const unitMap = {
  'கிலோ': 'kg', 'கிலோஸ்': 'kg', 'கி': 'kg', 'கில': 'kg', 'kg': 'kg',
  'கிராம்': 'g', 'கிராம்ஸ்': 'g', 'g': 'g', 'gram': 'g',
  'லிட்டர்': 'liter', 'liter': 'liter',
  'எம்எல்': 'ml', 'ml': 'ml',
  'பாக்கெட்': 'pkt', 'பாக்கட்': 'pkt', 'packet': 'pkt', 'pkt': 'pkt',
  'பீஸ்': 'pcs', 'pcs': 'pcs',
  'ரூபாய்': 'rs', 'ரூ': 'rs', 'rs': 'rs',
  'ச்': 'kg', 'கு': 'g'
};

function parseInput(text) {
  if (!text) return { quantity: 1, unit: 'kg', product: '' };
  let input = text.toLowerCase().trim();
  input = input.replace(/₹\s*(\d+)/g, '$1 ரூபாய்').replace(/₹/g, 'ரூபாய்');
  
  let processed = ` ${input} `;
  for (const [word, val] of Object.entries(tamilNumbers)) {
    processed = processed.replace(new RegExp(`(\\s)${word}(\\s)`, 'g'), `$1${val}$2`);
  }
  processed = processed.trim();
  processed = processed.replace(/(\d+(?:\.\d+)?)\s*ச்(\s|$)/g, '$1 கிலோ$2');
  processed = processed.replace(/(\d+(?:\.\d+)?)\s*கு(\s|$)/g, '$1 கிராம்$2');
  processed = processed.replace(/(\d+(?:\.\d+)?)(kg|g|ml|l|கிலோ|கிராம்|லிட்டர்|மில்லி)\b/g, '$1 $2');

  const words = processed.split(/\s+/);
  let pairs = [];
  let currentNum = null;
  let remainingWords = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (fractionWords[word]) { currentNum = (currentNum || 0) + fractionWords[word]; continue; }
    const num = parseFloat(word);
    if (!isNaN(num)) {
      if (currentNum !== null) remainingWords.push(currentNum.toString());
      currentNum = num; continue;
    }
    if (unitMap[word]) {
      pairs.push({ quantity: currentNum === null ? 1 : currentNum, unit: unitMap[word] });
      currentNum = null; continue;
    }
    if (currentNum !== null) { remainingWords.push(currentNum.toString()); currentNum = null; }
    remainingWords.push(word);
  }
  if (currentNum !== null) remainingWords.push(currentNum.toString());

  const noiseWords = ['ஒரு', 'ஒன்னு', 'ஒன்று', 'இரண்டு', 'ரெண்டு', 'ரண்டு', 'மூன்று', 'மூணு', 'நாலு', 'நான்கு', 'ஐந்து', 'ஐஞ்சு', 'அஞ்சு', 'ஆறு', 'ஏழு', 'எட்டு', 'ஒன்பது', 'பத்து', 'ஒன்னரை', 'ஒன்றரை', 'அரை', 'கால்', 'முக்கால்', 'பாக்கெட்', 'பாக்கட்', 'பீஸ்', 'எண்', 'ரூபாய்', 'ரூ'];
  remainingWords = remainingWords.filter(w => !noiseWords.includes(w)).map(w => w.replace(/(க்கு|க்)$/, ''));

  let mainQuantity = 1;
  let mainUnit = null;

  if (pairs.length > 0) {
    const countPair = pairs.find(p => ['pkt', 'pcs'].includes(p.unit));
    const rsPairs = pairs.filter(p => p.unit === 'rs');
    if (countPair) {
      mainQuantity = countPair.quantity;
      mainUnit = countPair.unit;
      pairs.forEach(p => {
        if (p !== countPair) {
          const unitLabel = Object.keys(unitMap).find(k => unitMap[k] === p.unit && k.length > 1) || p.unit;
          remainingWords.push(p.quantity + ' ' + unitLabel);
        }
      });
    } else {
      const nonRsPairs = pairs.filter(p => p.unit !== 'rs');
      if (nonRsPairs.length > 0) {
        const lastPair = nonRsPairs[nonRsPairs.length - 1];
        mainQuantity = lastPair.quantity;
        mainUnit = lastPair.unit;
        nonRsPairs.slice(0, -1).forEach(p => {
          const unitLabel = Object.keys(unitMap).find(k => unitMap[k] === p.unit && k.length > 1) || p.unit;
          remainingWords.push(p.quantity + ' ' + unitLabel);
        });
      } else {
        mainQuantity = 1;
        mainUnit = 'pkt';
      }
      rsPairs.forEach(p => { remainingWords.push(p.quantity + ' ரூபாய்'); });
    }
  }

  return { quantity: mainQuantity, unit: mainUnit || 'kg', product: remainingWords.join(' ').trim() };
}

// ===== TESTS =====
console.log("Test 1: ஆச்சி சிக்கன் மசாலா 50 கிராம் 3 பாக்கெட்");
console.log(parseInput("ஆச்சி சிக்கன் மசாலா 50 கிராம் 3 பாக்கெட்"));

console.log("\nTest 2: ஆச்சி சிக்கன் மசாலா ₹10 பாக்கெட் ரெண்டு");
console.log(parseInput("ஆச்சி சிக்கன் மசாலா ₹10 பாக்கெட் ரெண்டு"));

console.log("\nTest 3: ஆச்சி சிக்கன் மசாலா 10 ரூபாய் பாக்கெட் அஞ்சு");
console.log(parseInput("ஆச்சி சிக்கன் மசாலா 10 ரூபாய் பாக்கெட் அஞ்சு"));

console.log("\nTest 4: சர்க்கரை 2 கிலோ");
console.log(parseInput("சர்க்கரை 2 கிலோ"));

console.log("\nTest 5: மிளகு ஒரு கிலோ");
console.log(parseInput("மிளகு ஒரு கிலோ"));
