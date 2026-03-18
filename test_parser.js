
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
    'கிலோ': 'kg', 'கிலோஸ்': 'kg',
    'கிராம்': 'g', 'கிராம்ஸ்': 'g',
    'லிட்டர்': 'liter', 'எம்எல்': 'ml',
    'பாக்கெட்': 'pkt', 'பாக்கட்': 'pkt', 'பாக்கெட்ஸ்': 'pkt',
    'பீஸ்': 'pcs', 'பீஸஸ்': 'pcs', 'எண்': 'pcs',
    'kg': 'kg', 'kgs': 'kg', 'kilo': 'kg', 'kilogram': 'kg', 'kilograms': 'kg',
    'g': 'g', 'gram': 'g', 'grams': 'g',
    'liter': 'liter', 'litre': 'liter', 'liters': 'liter', 'litres': 'liter', 'l': 'liter',
    'ml': 'ml', 'milliliter': 'ml', 'millilitre': 'ml',
    'pcs': 'pcs', 'piece': 'pcs', 'pieces': 'pcs', 'nos': 'pcs', 'number': 'pcs',
    'packet': 'pkt', 'pack': 'pkt', 'pkt': 'pkt',
  };

  const phoneticSuffixes = ['ச்', 'க்', 'ப்', 'த்', 'இச்', 'இச்ச்', 'ஆ', 'ஏ', 'ich', 'ichi', 's', 'z'];

  let quantity = null;
  let unit = 'kg';
  let normalizedText = text
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const packetSizes = ['50', '100', '200', '250', '500', '750'];
  const isKiloCase = normalizedText.includes('கிலோ') || normalizedText.includes('kg') || normalizedText.includes('kilo');

  const countBasedKeywords = ['பாக்கெட்', 'பாக்கட்', 'பாக்கெட்ஸ்', 'packet', 'pkt', 'pack', 'பீஸ்', 'பீஸஸ்', 'pcs', 'piece', 'pieces', 'nos', 'number', 'எண்'];
  const isCountBased = countBasedKeywords.some(k => normalizedText.includes(k));

  const words = normalizedText.split(/\s+/);
  let sizeFound = null;

  if (!isKiloCase) {
    for (const word of words) {
      if (packetSizes.includes(word)) {
        sizeFound = word;
        break;
      }
    }
  }

  if (isCountBased) {
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (unitMap[w] === 'pkt' || unitMap[w] === 'pcs') {
        unit = unitMap[w];
        const prev = words[i-1];
        const next = words[i+1];
        const prevVal = prev && (tamilNumbers[prev] || (/^\d+$/.test(prev) ? parseFloat(prev) : null));
        const nextVal = next && (tamilNumbers[next] || (/^\d+$/.test(next) ? parseFloat(next) : null));

        if (prevVal && String(prevVal) !== sizeFound) {
          quantity = prevVal;
        } else if (nextVal && String(nextVal) !== sizeFound) {
          quantity = nextVal;
        } else if (prevVal || nextVal) {
          quantity = 1;
        }
      }
    }
  }

  if (quantity === null) {
    const packetMatch = normalizedText.match(/(\d+)\s*(g|ml|kg|l)\b/);
    if (packetMatch) {
      const val = parseFloat(packetMatch[1]);
      const u = unitMap[packetMatch[2]] || packetMatch[2];
      
      if (!isKiloCase && packetSizes.includes(String(val))) {
        quantity = 1;
        unit = 'pkt';
      } else {
        quantity = val;
        unit = u;
      }
    }

    if (quantity === null) {
      for (const word of words) {
        const val = tamilNumbers[word] || (/^\d+(\.\d+)?/.test(word) ? parseFloat(word) : null);
        if (val !== null) {
          if (isKiloCase) {
            quantity = val;
            break;
          } else if (String(val) !== sizeFound) {
            quantity = val;
            break;
          }
        }
      }
      
      for (const [word, val] of Object.entries(fractionWords)) {
        if (normalizedText.includes(word)) {
          quantity = (quantity || 1) * val;
          break;
        }
      }
    }
  }

  if (quantity === null) quantity = 1;
  if (sizeFound && !isKiloCase) unit = 'pkt';

  const cleanedWords = [];
  let unitIdentified = false;
  let quantityIdentified = false;

  for (const word of words) {
    const isUnit = unitMap[word];
    const val = tamilNumbers[word] || (/^\d+(\.\d+)?/.test(word) ? parseFloat(word) : null);
    
    if (sizeFound && String(val) === sizeFound) {
      cleanedWords.push(word);
      continue;
    }

    if (isUnit) {
      if (isCountBased || isKiloCase) {
        if (isUnit === unit && !unitIdentified) {
          unitIdentified = true;
          continue;
        }
      } else if (sizeFound) {
        cleanedWords.push(word);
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

const testCases = [
  "வடவம் 100 கிராம் ஒரு பாக்கெட்",
  "மிளகு 100",
  "மிளகு 100 கிராம்",
  "மிளகு 500 ரெண்டு பாக்கெட்",
  "மிளகு 1 கிலோ",
  "மிளகு 2 கிலோ",
  "சர்க்கரை அரை கிலோ",
  "உப்பு 1",
  "நெய் 200 எம்எல்",
  "நெய் 200 ஒரு பாக்கெட்"
];

testCases.forEach(input => {
  console.log(`Input: "${input}"`);
  console.log(JSON.stringify(parseInput(input), null, 2));
  console.log('---');
});
