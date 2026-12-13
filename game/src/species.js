// The estuary's twelve residents. Rarity drives the catch card's colour,
// the ledger's stars and the market price; behaviour drives the fight:
// `fight` is stamina, `surge` how hard it lunges, `depth` where it cruises.
export const RARITIES = [
  { name: 'Common',   color: '#b8c7d9', stars: 1 },
  { name: 'Uncommon', color: '#7fe0a8', stars: 2 },
  { name: 'Rare',     color: '#6fc3ff', stars: 3 },
  { name: 'Epic',     color: '#c99aff', stars: 4 },
  { name: 'Legendary',color: '#ffd166', stars: 5 },
];

export const SPECIES = [
  { id:'sprat',   name:'Lantern Sprat',    rarity:0, weight:26, kg:[0.08,0.4],  price:6,   fight:0.35, surge:0.5, depth:0.25, body:'#9fd8e8', belly:'#e8fbff', fin:'#5aa7c4', note:'Gathers under the market lamps.' },
  { id:'mullet',  name:'Mudskip Mullet',   rarity:0, weight:22, kg:[0.3,1.1],   price:11,  fight:0.5,  surge:0.7, depth:0.45, body:'#8fae94', belly:'#e6efdc', fin:'#5d7d63', note:'Leaps at dusk, mostly for show.' },
  { id:'perch',   name:'Canal Perch',      rarity:0, weight:18, kg:[0.4,1.6],   price:15,  fight:0.6,  surge:0.8, depth:0.55, body:'#d9a05b', belly:'#ffe9c4', fin:'#a86f35', note:'Stripes like awning canvas.' },
  { id:'goby',    name:'Inkpot Goby',      rarity:1, weight:13, kg:[0.2,0.9],   price:24,  fight:0.55, surge:1.0, depth:0.8,  body:'#5b5f8a', belly:'#c9cdea', fin:'#3c4066', note:'Squirts a puff of ink when startled.' },
  { id:'bream',   name:'Paperfan Bream',   rarity:1, weight:11, kg:[0.8,2.6],   price:34,  fight:0.8,  surge:0.9, depth:0.5,  body:'#e8c8d8', belly:'#fff2f7', fin:'#c48aa6', note:'Fins open like a festival fan.' },
  { id:'eel',     name:'Ribbon Eel',       rarity:1, weight:9,  kg:[0.6,2.2],   price:42,  fight:1.0,  surge:1.2, depth:0.85, body:'#4f9d8f', belly:'#d2f2e4', fin:'#2f6d61', note:'Ties itself in knots around pilings.', eel:true },
  { id:'koi',     name:'Ember Koi',        rarity:2, weight:7,  kg:[1.2,4.5],   price:75,  fight:1.1,  surge:1.1, depth:0.35, body:'#ff8c5a', belly:'#fff0dd', fin:'#d95f33', note:'Said to carry a coal from the first lantern.' },
  { id:'catfish', name:'Bell Catfish',     rarity:2, weight:6,  kg:[2.0,7.0],   price:88,  fight:1.35, surge:1.3, depth:0.9,  body:'#6b7fa3', belly:'#dde6f2', fin:'#46587a', note:'Whiskers chime faintly against the hull.', whiskers:true },
  { id:'ray',     name:'Moonwing Ray',     rarity:2, weight:5,  kg:[3.0,9.0],   price:120, fight:1.5,  surge:1.0, depth:0.7,  body:'#7a8fd0', belly:'#eef1ff', fin:'#5568a8', note:'Glides like a kite under the surface.', ray:true },
  { id:'sturgeon',name:'Old Ferryman',     rarity:3, weight:3.2,kg:[6.0,16.0],  price:210, fight:1.9,  surge:1.6, depth:0.88, body:'#8a7a5c', belly:'#efe6d2', fin:'#5f5138', note:'Older than the ferry, and knows it.' },
  { id:'dragon',  name:'Glass Dragonfish', rarity:3, weight:2.4,kg:[1.5,5.0],   price:260, fight:1.7,  surge:1.9, depth:0.6,  body:'#a8e6ff', belly:'#ffffff', fin:'#ff9ad5', note:'Transparent, except for its temper.', eel:true },
  { id:'leviathan',name:'The Lantern Leviathan', rarity:4, weight:1.1, kg:[18,42], price:650, fight:2.6, surge:2.2, depth:0.75, body:'#ffd166', belly:'#fff6da', fin:'#e09a2b', note:'One lantern in the market is lit for it alone.' },
];

// Night, lantern-light and fine bait all tilt the odds toward the rare end.
export function rollSpecies(rng, { night = 0, baitTier = 0, lantern = false } = {}) {
  const tilt = 1 + night * 0.9 + baitTier * 0.55 + (lantern ? 0.8 : 0);
  const rows = SPECIES.map((s) => ({
    ...s,
    weight: s.weight * (s.rarity >= 2 ? tilt : 1 / Math.sqrt(tilt)),
  }));
  const picked = rng.weighted(rows);
  const species = SPECIES.find((s) => s.id === picked.id);
  const kg = rng.range(species.kg[0], species.kg[1]);
  const sizeFrac = (kg - species.kg[0]) / (species.kg[1] - species.kg[0]);
  const value = Math.round(species.price * (0.55 + sizeFrac * 1.1));
  return { species, kg, value, sizeFrac };
}

// The market stall: bait tempts rarer fish, rods forgive tension,
// the lantern wakes the deep, a bigger creel stretches the streak bonus.
export const SHOP = [
  { id:'bait1', name:'Shrimp Paste Bait', price:60,  kind:'bait', tier:1, desc:'Rarer fish take an interest.' },
  { id:'bait2', name:'Glowworm Bait',     price:180, kind:'bait', tier:2, desc:'The deep notices your hook.' },
  { id:'rod1',  name:'Bamboo Rod Mk II',  price:120, kind:'rod',  tier:1, desc:'Wider safe tension zone.' },
  { id:'rod2',  name:'Ferryman’s Rod',    price:340, kind:'rod',  tier:2, desc:'Huge safe zone, faster reel.' },
  { id:'lamp',  name:'Storm Lantern',     price:220, kind:'lamp', tier:1, desc:'Legendaries drift closer.' },
  { id:'creel', name:'Woven Creel',       price:90,  kind:'creel',tier:1, desc:'Streak bonus lasts longer.' },
];
