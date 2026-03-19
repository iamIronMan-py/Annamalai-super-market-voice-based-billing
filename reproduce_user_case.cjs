
const products = [
  { id: '1', name: 'சீரகம் 100 கிராம்', price: 50 },
  { id: '2', name: 'பெருஞ்சீரகம் 100 கிராம்', price: 60 }
];

// Replicating sorting logic from Billing.jsx
const sortedProducts = [...products].sort((a, b) => b.name.length - a.name.length);

function isWholeWordMatch(text, query) {
  if (!text || !query) return false;
  let index = text.indexOf(query);
  while (index !== -1) {
    const before = index === 0 || text[index - 1] === ' ';
    const after = index + query.length === text.length || text[index + query.length] === ' ';
    if (before && after) return true;
    index = text.indexOf(query, index + 1);
  }
  return false;
}

function findMatch(query, products) {
  // 1. Exact match
  let matched = products.find(p => p.name.toLowerCase().trim() === query);
  if (matched) return { matched, type: 'exact' };

  // 2. Whole word match
  matched = products.find(p => isWholeWordMatch(p.name.toLowerCase(), query));
  if (matched) return { matched, type: 'whole-word' };

  // 3. Fallback broad match
  matched = products.find(p => p.name.toLowerCase().includes(query) || query.includes(p.name.toLowerCase()));
  if (matched) return { matched, type: 'broad' };

  return null;
}

const testQuery = "சீரகம் 100 கிராம்";
const result = findMatch(testQuery.toLowerCase(), sortedProducts);

console.log("Query:", testQuery);
console.log("Products (Sorted):", sortedProducts.map(p => p.name));
if (result) {
  console.log("Matched:", result.matched.name, "(Type: " + result.type + ")");
} else {
  console.log("No match found.");
}

// Test with just "சீரகம்"
const testQuery2 = "சீரகம்";
const result2 = findMatch(testQuery2.toLowerCase(), sortedProducts);
console.log("\nQuery:", testQuery2);
if (result2) {
  console.log("Matched:", result2.matched.name, "(Type: " + result2.type + ")");
} else {
  console.log("No match found.");
}
