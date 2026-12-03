import { mulberry32, pick } from './rng.js'

// The four hackers. Each one exploits a real weakness that attackers use in practice.
export const ATTACKERS = {
  goblin: { name: 'Dictionary Goblin', emoji: '👺', color: '#ff3d7f', skill: 'Tries leaked passwords & common words' },
  sniffer: { name: 'Pattern Sniffer', emoji: '🐀', color: '#ffb02e', skill: 'Smells keyboard walks, repeats & years' },
  wraith: { name: 'Rainbow Wraith', emoji: '👻', color: '#b07cff', skill: 'Looks short passwords up in precomputed tables' },
  golem: { name: 'Brute-Force Golem', emoji: '🗿', color: '#35e0ff', skill: 'Tries every combination, 10 billion per second' },
}

export function planBattle(a) {
  const raw = []

  // 1. Dictionary Goblin
  const wordList = a.findings.filter((f) => f.type === 'word').map((f) => f.text)
  if (a.common) {
    raw.push({ who: 'goblin', damage: 100, text: `"${a.findings[0].text}"? That's on every leaked list! Instant knockout.` })
  } else if (wordList.length) {
    raw.push({ who: 'goblin', damage: Math.min(70, 22 * wordList.length), text: `Found dictionary word${wordList.length > 1 ? 's' : ''}: ${wordList.map((w) => `"${w}"`).join(', ')}. Leetspeak doesn't fool me.` })
  } else {
    raw.push({ who: 'goblin', damage: 0, text: 'Searched 14 million leaked passwords… no match. The goblin sulks away.' })
  }

  // 2. Pattern Sniffer
  const pats = a.findings.filter((f) => ['sequence', 'repeat', 'year'].includes(f.type))
  let pDmg = Math.min(60, 15 * pats.length)
  if (a.classCount <= 1 && a.length > 0) pDmg += 10
  if (pDmg > 0) {
    const parts = pats.map((p) => `"${p.text}"`)
    if (a.classCount <= 1) parts.push('only one type of character')
    raw.push({ who: 'sniffer', damage: pDmg, text: `Sniff sniff… I smell ${parts.join(', ')}.` })
  } else {
    raw.push({ who: 'sniffer', damage: 0, text: 'No patterns, no years, no keyboard walks. Nothing to sniff.' })
  }

  // 3. Rainbow Wraith
  if (a.length < 8) raw.push({ who: 'wraith', damage: 35, text: `Only ${a.length} characters? It's already in my rainbow table.` })
  else if (a.length < 12) raw.push({ who: 'wraith', damage: 15, text: `${a.length} characters… my tables almost reach. A painful scratch.` })
  else raw.push({ who: 'wraith', damage: 0, text: `${a.length} characters is too long for my tables. I fade away.` })

  // 4. Brute-Force Golem
  const s = a.crackSeconds
  let gDmg = 0
  if (s < 3600) gDmg = 100
  else if (s < 86400 * 30) gDmg = 60
  else if (s < 3.156e7 * 100) gDmg = 25
  raw.push({
    who: 'golem',
    damage: gDmg,
    text: gDmg >= 100
      ? `Cracked by brute force ${a.crackText === 'instantly' ? 'instantly' : 'in ' + a.crackText}. SMASH!`
      : gDmg > 0
        ? `I'd need ${a.crackText}. Long… but I'm patient.`
        : `I'd need ${a.crackText}. The golem crumbles to dust.`,
  })

  // Apply attacks in order; the battle stops when HP hits zero.
  const attacks = []
  let hp = 100
  for (const atk of raw) {
    hp = Math.max(0, hp - atk.damage)
    attacks.push({ ...atk, hpAfter: hp })
    if (hp === 0) break
  }
  const killer = hp === 0 ? attacks[attacks.length - 1].who : null
  return { attacks, survived: hp > 0, finalHp: hp, killer }
}

// Monster names, generated from the same seed as its looks.
const START = ['Grr', 'Zog', 'Blip', 'Mor', 'Kra', 'Snu', 'Vex', 'Glo', 'Thra', 'Pim', 'Dra', 'Quo', 'Bork', 'Fiz', 'Nyx', 'Ulg']
const MID = ['ba', 'zi', 'lo', 'rk', 'mi', 'tho', 'gu', 'xa', 'nu', 'pe', 'dro', 'ka']
const END = ['zilla', 'tron', 'moth', 'gor', 'ling', 'byte', 'rax', 'fang', 'ooze', 'saur', 'ghast', 'nox']
const TITLES = [
  ['the Fragile', 'the Uncracked (for now)', 'the Wobbly Egg', 'the Not-Yet-Born'],
  ['the Squeaky', 'the Nervous', 'the Tiny Biter', 'the Hopeful'],
  ['the Fierce', 'the Stubborn', 'Gnawer of Botnets', 'the Toothy'],
  ['the Unbreakable', 'Devourer of Firewalls', 'the Hashbreaker', 'Bane of Script Kiddies'],
  ['Emperor of Entropy', 'the Uncrackable', 'Eater of Golems', 'Last Boss of Brute Force'],
]

export function monsterName(seed, stage) {
  const rng = mulberry32(seed ^ 0x9e3779b9)
  const name = pick(rng, START) + pick(rng, MID) + pick(rng, END)
  return { name, title: pick(rng, TITLES[stage]) }
}
