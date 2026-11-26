
const fs = require('fs');
const path = require('path');

// 1. Read files
const graniteFile = fs.readFileSync(path.join(__dirname, '../src/data/granite-products.ts'), 'utf-8');
const marbleFile = fs.readFileSync(path.join(__dirname, '../src/data/marble-products.ts'), 'utf-8');
const productDataFile = fs.readFileSync(path.join(__dirname, '../src/lib/product-data.ts'), 'utf-8');
const csvPath = path.join(__dirname, '../SEO/Data_Inputs/master_page_rollout_manifest.csv');
const csvContent = fs.readFileSync(csvPath, 'utf-8');

// Parse granite products
const granites = [];
const gBlocks = graniteFile.split(/\{\s*slug:\s*'/);
for (const b of gBlocks.slice(1)) {
  const slug = b.slice(0, b.indexOf("'"));
  const nameM = b.match(/name:\s*'([^']+)'/);
  if (nameM) {
    granites.push({ slug, name: nameM[1], category: 'granite' });
  }
}

// Parse marble products
const marbles = [];
const mBlocks = marbleFile.split(/\{\s*slug:\s*'/);
for (const b of mBlocks.slice(1)) {
  const slug = b.slice(0, b.indexOf("'"));
  const nameM = b.match(/name:\s*'([^']+)'/);
  const catM = b.match(/category:\s*'([^']+)'/);
  if (nameM) {
    marbles.push({ slug, name: nameM[1], category: catM ? catM[1] : 'marble' });
  }
}

// Parse productsData
const others = [];
const pBlocks = productDataFile.split(/\{\s*slug:\s*['"]/);
for (const b of pBlocks.slice(1)) {
  const slugEnd = b.search(/['"]/);
  const slug = b.slice(0, slugEnd);
  const nameM = b.match(/name:\s*['"]([^'"]+)['"]/);
  const typeM = b.match(/type:\s*['"]([^'"]+)['"]/);
  if (nameM && typeM) {
    const name = nameM[1];
    const type = typeM[1];
    if (!granites.some(g => g.slug === slug) && !marbles.some(m => m.slug === slug)) {
      others.push({ slug, name, category: type });
    }
  }
}

const allCatalogStones = [...granites, ...marbles, ...others];
console.log(`Parsed total stones: ${allCatalogStones.length} (Granite: ${granites.length}, Marble: ${marbles.length}, Others: ${others.length})`);

// Breakdown by type
const byCat = {};
allCatalogStones.forEach(s => {
  byCat[s.category] = (byCat[s.category] || 0) + 1;
});
console.log('Categories breakdown:', byCat);

const LOCATIONS = [
  { id: 'delhi', name: 'Delhi NCR' },
  { id: 'mumbai', name: 'Mumbai' },
  { id: 'bangalore', name: 'Bengaluru' },
  { id: 'ludhiana', name: 'Ludhiana' },
  { id: 'ahmedabad', name: 'Ahmedabad' },
  { id: 'surat', name: 'Surat' },
  { id: 'indore', name: 'Indore' },
  { id: 'gurugram', name: 'Gurugram' },
  { id: 'pune', name: 'Pune' },
  { id: 'nagpur', name: 'Nagpur' },
  { id: 'mysuru', name: 'Mysuru' },
  { id: 'karnataka', name: 'Karnataka' },
  { id: 'hyderabad', name: 'Hyderabad' },
  { id: 'jaipur', name: 'Jaipur' },
  { id: 'rajasthan', name: 'Rajasthan' },
  { id: 'kishangarh', name: 'Kishangarh' },
];

function buildStoneSlug(stoneSlug, category, locationId) {
  const cat = category === 'imported-marble' ? 'marble' : category;
  let base = stoneSlug;
  if (!base.endsWith(`-${cat}`)) {
    base = `${base}-${cat}`;
  }
  return `${base}-in-${locationId}`;
}

// Split CSV into: pre-P-Stone, and post-P-Stone
const csvLines = csvContent.trim().split('\n');
const header = csvLines[0];

const preLines = [];
const postLines = [];
let passedStone = false;

for (let i = 1; i < csvLines.length; i++) {
  const line = csvLines[i];
  if (line.includes(',P-Stone,')) {
    passedStone = true;
    continue; // will replace all P-Stone entries
  }
  if (!passedStone) {
    preLines.push(line);
  } else {
    postLines.push(line);
  }
}

let nextId = 1;
const renumberedPre = preLines.map(line => {
  const parts = line.split(',');
  parts[0] = nextId++;
  return parts.join(',');
});

const stoneRows = [];
for (const stone of allCatalogStones) {
  const cat = stone.category === 'imported-marble' ? 'marble' : stone.category;
  const catCap = cat.charAt(0).toUpperCase() + cat.slice(1);
  for (const loc of LOCATIONS) {
    const slug = buildStoneSlug(stone.slug, cat, loc.id);
    const id = nextId++;
    const kw = `"${stone.name.toLowerCase()} in ${loc.name.toLowerCase()}"`;
    const title = `"${stone.name} in ${loc.name} | Slabs & Rates"`;
    const dims = `"Stone:${stone.name}|L:${loc.name}|M:${catCap}"`;
    const wave = 'Wave 3';
    const grounding = `${stone.slug}|${loc.id}`;
    stoneRows.push(`${id},${slug},/${slug},P-Stone,${kw},${title},${dims},${wave},${grounding}`);
  }
}

const renumberedPost = postLines.map(line => {
  const parts = line.split(',');
  parts[0] = nextId++;
  return parts.join(',');
});

const newCsv = [header, ...renumberedPre, ...stoneRows, ...renumberedPost].join('\n');
fs.writeFileSync(csvPath, newCsv, 'utf-8');
console.log(`Updated CSV: ${renumberedPre.length} pre-stone, ${stoneRows.length} P-Stone, ${renumberedPost.length} post-stone. Total: ${renumberedPre.length + stoneRows.length + renumberedPost.length} rows.`);
