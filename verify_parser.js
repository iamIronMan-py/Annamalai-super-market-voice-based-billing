import { parseInput } from './src/utils/parser.js';

const testCases = [
  "நாட்டு சக்கரை 2 ச்",
  "எள்ளு 100 கு",
  "அரை லிட்டர் நல்லெண்ணெய்",
  "ஒன்னு கிலோ பருப்பு",
  "ரெண்டு பாக்கெட் மிளகு",
  "500 கிராம் சர்க்கரை",
  "100 கு சீரகம்",
  "2 ச் அரிசி"
];

testCases.forEach(input => {
  console.log(`Input: "${input}"`);
  const result = parseInput(input);
  console.log(JSON.stringify(result, null, 2));
  console.log('---');
});
