const products = [
  { id: '1', name: 'சீரகம் 100 கிராம்', price: 50 },
  { id: '2', name: 'பெருஞ்சீரகம் 100 கிராம்', price: 60 }
].sort((a, b) => b.name.length - a.name.length);

function isWholeWordMatch(text, query) {
  const index = text.indexOf(query);
  if (index === -1) return false;
  
  const before = index === 0 || text[index - 1] === ' ';
  const after = index + query.length === text.length || text[index + query.length] === ' ';
  
  return before && after;
}

function findBestMatch(query, products) {
  const q = query.toLowerCase().trim();
  
  // 1. Exact
  let matched = products.find(p => p.name.toLowerCase().trim() === q);
  if (matched) return matched;
  
  // 2. Whole Word (Supports multi-word query)
  matched = products.find(p => isWholeWordMatch(p.name.toLowerCase(), q));
  if (matched) return matched;
  
  // 3. Fallback broad
  return products.find(p => p.name.toLowerCase().includes(q));
}

const query = "சீரகம் 100";
const best = findBestMatch(query, products);

console.log("Query:", query);
console.log("Products (Sorted):", products.map(p => p.name));
console.log("Best Match:", best ? best.name : "NONE");
