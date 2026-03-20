import { parseInput, splitMultipleItems } from './src/utils/parser.js';

// Test 1: splitMultipleItems
const input1 = "ஆச்சி சிக்கன் மசாலா 50 கிராம் 3 பாக்கெட்";
console.log("=== splitMultipleItems ===");
console.log("Input:", input1);
console.log("Segments:", splitMultipleItems(input1));

// Test 2: parseInput on the full string
console.log("\n=== parseInput (full) ===");
const result1 = parseInput(input1);
console.log("Result:", JSON.stringify(result1, null, 2));

// Test 3: What about ₹10 version
const input2 = "ஆச்சி சிக்கன் மசாலா ₹10 பாக்கெட் ரெண்டு";
console.log("\n=== splitMultipleItems (₹10) ===");
console.log("Input:", input2);
console.log("Segments:", splitMultipleItems(input2));
console.log("parseInput:", JSON.stringify(parseInput(input2), null, 2));

// Test 4: 10 ரூபாய் version  
const input3 = "ஆச்சி சிக்கன் மசாலா 10 ரூபாய் பாக்கெட் அஞ்சு";
console.log("\n=== parseInput (10 ரூபாய் அஞ்சு) ===");
console.log("Segments:", splitMultipleItems(input3));
console.log("parseInput:", JSON.stringify(parseInput(input3), null, 2));

// Test 5: Simple
const input4 = "சர்க்கரை 2 கிலோ";
console.log("\n=== parseInput (simple) ===");
console.log("parseInput:", JSON.stringify(parseInput(input4), null, 2));
