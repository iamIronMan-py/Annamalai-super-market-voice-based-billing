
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

// Emulating the NEW improved logic (without broad fallback)
function findMatchNew(query, products) {
  // 1. Exact match
  let matched = products.find(p => p.name.toLowerCase().trim() === query);
  if (matched) return { matched, type: 'exact' };

  // 2. Whole word match
  matched = products.find(p => isWholeWordMatch(p.name.toLowerCase(), query));
  if (matched) return { matched, type: 'whole-word' };

  // 3. Fallback broad match REMOVED
  
  return null;
}

console.log("--- Verification of Fix ---");

// Test Case 1: Search for exactly "சீரகம் 100 கிராம்"
const query1 = "சீரகம் 100 கிராம்";
const res1 = findMatchNew(query1.toLowerCase(), sortedProducts);
console.log(`Query: "${query1}"`);
console.log(`Expected: "சீரகம் 100 கிராம்" (exact)`);
console.log(`Actual: ${res1 ? res1.matched.name + " (" + res1.type + ")" : "NONE"}`);

// Test Case 2: Search for "சீரகம்" when only "சீரகம் 100 கிராம்" and "பெருஞ்சீரகம் 100 கிராம்" are in DB
const query2 = "சீரகம்";
const res2 = findMatchNew(query2.toLowerCase(), sortedProducts);
console.log(`\nQuery: "${query2}"`);
console.log(`Expected: "சீரகம் 100 கிராம்" (whole-word)`);
console.log(`Actual: ${res2 ? res2.matched.name + " (" + res2.type + ")" : "NONE"}`);

// Test Case 3: Search for "சீரகம்" when ONLY "பெருஞ்சீரகம் 100 கிராம்" is in DB
const lonelyProducts = [{ id: '2', name: 'பெருஞ்சீரகம் 100 கிராம்', price: 60 }];
const res3 = findMatchNew(query2.toLowerCase(), lonelyProducts);
console.log(`\nQuery: "${query2}" (with only "பெருஞ்சீரகம்" in DB)`);
console.log(`Expected: NONE`);
console.log(`Actual: ${res3 ? res3.matched.name + " (" + res3.type + ")" : "NONE"}`);

if (res1 && res1.matched.id === '1' && res2 && res2.matched.id === '1' && !res3) {
  console.log("\nVERIFICATION SUCCESSFUL: Strict matching works as expected.");
} else {
  console.log("\nVERIFICATION FAILED!");
  process.exit(1);
}
