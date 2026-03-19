
const tamilToEnglishMap = {
  'கடுகு': 'Mustard', 'கடுகுக்கு': 'Mustard',
  'வெந்தயம்': 'Fenugreek', 'வெந்தயத்துக்கு': 'Fenugreek',
};

function splitMultipleItems(text) {
  let cleanedText = text.toLowerCase()
    .replace(/(\d+)\s*கு(\s|$)/g, '$1 கிராம்$2')
    .replace(/(\d+)\s*ச்(\s|$)/g, '$1 கிலோ$2');

  const productStarts = new Set(Object.keys(tamilToEnglishMap).map(k => k.split(' ')[0]));
  const words = cleanedText.split(/\s+/);
  const segments = [];
  let currentSegment = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const isNewProduct = i > 0 && currentSegment.length > 0 && productStarts.has(word);

    if (isNewProduct) {
      segments.push(currentSegment.join(' ').trim());
      currentSegment = [word];
    } else {
      currentSegment.push(word);
    }
  }
  if (currentSegment.length > 0) segments.push(currentSegment.join(' ').trim());
  return segments;
}

const input = "கடுகு 100 கிராம் ஒரு பாக்கெட் வெந்தயம் 100 கிராம் ரெண்டு பாக்கெட்";
const segments = splitMultipleItems(input);

console.log("SEGMENTS_START");
segments.forEach(s => console.log(s));
console.log("SEGMENTS_END");
