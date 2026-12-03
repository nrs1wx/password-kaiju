// Password analysis — everything runs locally in the browser, nothing is sent anywhere.
// Idea: split the password into "pieces" an attacker would guess separately
// (dictionary words, keyboard walks, repeats, years, random chars) and add up
// how many bits of guessing each piece costs.

const COMMON = [
  '123456', 'password', '123456789', '12345678', '12345', 'qwerty', 'qwerty123', '1q2w3e4r',
  '111111', '1234567', 'dragon', '123123', 'baseball', 'abc123', 'football', 'monkey',
  'letmein', '696969', 'shadow', 'master', '666666', 'qwertyuiop', '123321', 'mustang',
  '1234567890', 'michael', '654321', 'superman', '1qaz2wsx', '7777777', '121212', '000000',
  'qazwsx', '123qwe', 'killer', 'trustno1', 'jordan', 'jennifer', 'zxcvbnm', 'asdfgh',
  'hunter', 'buster', 'soccer', 'harley', 'batman', 'andrew', 'tigger', 'sunshine',
  'iloveyou', 'charlie', 'robert', 'thomas', 'hockey', 'ranger', 'daniel', 'starwars',
  '112233', 'george', 'computer', 'michelle', 'jessica', 'pepper', '1111', 'zxcvbn',
  '555555', '11111111', '131313', 'freedom', '777777', 'pass', 'maggie', '159753',
  'aaaaaa', 'ginger', 'princess', 'joshua', 'cheese', 'amanda', 'summer', 'love',
  'ashley', 'nicole', 'chelsea', 'matthew', 'access', 'yankees', '987654321', 'dallas',
  'austin', 'thunder', 'taylor', 'matrix', 'admin', 'welcome', 'login', 'passw0rd',
  'password1', 'password123', 'qwerty1', 'abc12345', 'iloveyou1', 'monkey123', 'football1',
  'secret', 'whatever', 'hello', 'hello123', 'test', 'test123', 'guest', 'root', 'toor',
  'changeme', 'default', 'p@ssword', 'p@ssw0rd', 'admin123', 'qwe123', 'zaq12wsx',
]

const WORDS = [
  'password', 'qwerty', 'dragon', 'monkey', 'letmein', 'shadow', 'master', 'michael',
  'superman', 'killer', 'trustno', 'jordan', 'hunter', 'soccer', 'batman', 'tigger',
  'sunshine', 'iloveyou', 'love', 'charlie', 'starwars', 'computer', 'princess', 'freedom',
  'summer', 'winter', 'spring', 'autumn', 'admin', 'welcome', 'login', 'secret', 'hello',
  'test', 'guest', 'root', 'football', 'baseball', 'hockey', 'cheese', 'pepper', 'ginger',
  'matrix', 'thunder', 'angel', 'baby', 'money', 'king', 'queen', 'star', 'moon', 'school',
  'apple', 'banana', 'orange', 'google', 'facebook', 'instagram', 'minecraft', 'pokemon',
  'naruto', 'ninja', 'hacker', 'gamer', 'boss', 'cool', 'super', 'magic', 'flower', 'sweet',
  'happy', 'lucky', 'dream', 'heart', 'blue', 'black', 'white', 'green', 'pink', 'purple',
  'cookie', 'chocolate', 'diamond', 'silver', 'golden', 'gold', 'tiger', 'lion', 'wolf',
  'eagle', 'shark', 'bear', 'panda', 'house', 'london', 'paris', 'almaty', 'astana',
  'kazakhstan', 'russia', 'america', 'jesus', 'alex', 'anna', 'maria', 'daniel', 'david',
  'john', 'ivan', 'user', 'pass', 'word', 'horse', 'battery', 'staple', 'correct', 'troubador',
  'kitty', 'puppy', 'game', 'music', 'family', 'friend', 'forever', 'number', 'fire', 'water',
]
const WORDS_SORTED = [...new Set(WORDS)].sort((a, b) => b.length - a.length)

const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', '1qaz2wsx3edc4rfv']

const LEET = { '@': 'a', '4': 'a', '0': 'o', '1': 'i', '!': 'i', '3': 'e', '$': 's', '5': 's', '7': 't', '+': 't', '8': 'b' }

const GUESSES_PER_SECOND = 1e10 // a strong offline GPU rig

export const STAGES = [
  { key: 'egg', name: 'Egg', min: 0 },
  { key: 'hatchling', name: 'Hatchling', min: 28 },
  { key: 'beast', name: 'Beast', min: 45 },
  { key: 'kaiju', name: 'Kaiju', min: 60 },
  { key: 'titan', name: 'Titan', min: 80 },
]

function charClass(ch) {
  if (/[a-z]/.test(ch)) return 'lower'
  if (/[A-Z]/.test(ch)) return 'upper'
  if (/[0-9]/.test(ch)) return 'digit'
  if (/[\x20-\x7e]/.test(ch)) return 'symbol'
  return 'other'
}

const POOL = { lower: 26, upper: 26, digit: 10, symbol: 33, other: 100 }

export function formatDuration(seconds) {
  if (!isFinite(seconds) || seconds > 4.35e17 * 1000) return 'longer than the universe has existed'
  if (seconds < 1) return 'instantly'
  const units = [
    ['century', 3.156e9],
    ['year', 3.156e7],
    ['month', 2.63e6],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ]
  if (seconds >= 3.156e9 * 1000) {
    const n = seconds / 3.156e7
    if (n >= 1e12) return `${(n / 1e12).toFixed(0)} trillion years`
    if (n >= 1e9) return `${(n / 1e9).toFixed(0)} billion years`
    if (n >= 1e6) return `${(n / 1e6).toFixed(0)} million years`
    return `${Math.round(n / 1000)} thousand years`
  }
  for (const [name, size] of units) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size)
      const plural = name === 'century' ? 'centuries' : name + 's'
      return `${n} ${n === 1 ? name : plural}`
    }
  }
  return 'instantly'
}

export function analyzePassword(pw) {
  const length = [...pw].length
  const classes = { lower: false, upper: false, digit: false, symbol: false, other: false }
  for (const ch of pw) classes[charClass(ch)] = true
  const pool = Object.entries(classes).reduce((s, [k, on]) => s + (on ? POOL[k] : 0), 0) || 1
  const classCount = Object.values(classes).filter(Boolean).length

  const findings = []
  let bits = 0
  const lower = pw.toLowerCase()
  const commonIndex = COMMON.indexOf(lower)

  if (length === 0) {
    return emptyResult()
  }

  if (commonIndex !== -1) {
    bits = Math.log2(commonIndex + 2) + 1
    findings.push({ type: 'common', text: pw })
  } else {
    const chars = [...pw]
    const covered = new Array(chars.length).fill(false)
    const lowerChars = chars.map((c) => c.toLowerCase())
    const norm = lowerChars.map((c) => LEET[c] || c).join('')

    const markRange = (start, len) => {
      for (let i = start; i < start + len; i++) covered[i] = true
    }
    const free = (start, len) => {
      for (let i = start; i < start + len; i++) if (covered[i]) return false
      return true
    }

    // 1) Dictionary words (also catches leetspeak like p@ssw0rd)
    for (const w of WORDS_SORTED) {
      if (w.length < 4) continue
      let idx = norm.indexOf(w)
      while (idx !== -1) {
        if (free(idx, w.length)) {
          const original = chars.slice(idx, idx + w.length).join('')
          const leet = lowerChars.slice(idx, idx + w.length).join('') !== w
          const caps = /[A-Z]/.test(original)
          bits += 11 + (leet ? 1 : 0) + (caps ? 1 : 0)
          findings.push({ type: 'word', text: original, word: w, leet })
          markRange(idx, w.length)
        }
        idx = norm.indexOf(w, idx + 1)
      }
    }

    // 2) Keyboard walks & alphabet/number sequences (qwerty, asdf, abcd, 1234, 9876)
    const lowerStr = lowerChars.join('')
    let i = 0
    while (i < chars.length - 2) {
      let best = 0
      for (let len = chars.length - i; len >= 3; len--) {
        const sub = lowerStr.slice(i, i + len)
        const rev = [...sub].reverse().join('')
        const inRow = KEYBOARD_ROWS.some((r) => r.includes(sub) || r.includes(rev))
        let seq = true
        const step = sub.charCodeAt(1) - sub.charCodeAt(0)
        if (Math.abs(step) !== 1) seq = false
        for (let k = 2; seq && k < sub.length; k++) if (sub.charCodeAt(k) - sub.charCodeAt(k - 1) !== step) seq = false
        if (((inRow && len >= 4) || seq) && free(i, len)) { best = len; break }
      }
      if (best) {
        bits += 4 + Math.log2(best)
        findings.push({ type: 'sequence', text: chars.slice(i, i + best).join('') })
        markRange(i, best)
        i += best
      } else i++
    }

    // 3) Repeated characters (aaaa, 1111, !!!!)
    i = 0
    while (i < chars.length) {
      let j = i
      while (j + 1 < chars.length && chars[j + 1] === chars[i]) j++
      const len = j - i + 1
      if (len >= 3 && free(i, len)) {
        bits += Math.log2(POOL[charClass(chars[i])]) + Math.log2(len)
        findings.push({ type: 'repeat', text: chars.slice(i, j + 1).join('') })
        markRange(i, len)
      }
      i = j + 1
    }

    // 4) Years (1990, 2007 ...) — birthdays are the second thing attackers try
    const yearRe = /(19|20)\d{2}/g
    let m
    while ((m = yearRe.exec(pw)) !== null) {
      const start = [...pw.slice(0, m.index)].length
      if (free(start, 4)) {
        bits += 7
        findings.push({ type: 'year', text: m[0] })
        markRange(start, 4)
      }
    }

    // 5) Everything left looks random: each char costs log2(pool) bits
    const freeCount = covered.filter((c) => !c).length
    bits += freeCount * Math.log2(pool)
  }

  bits = Math.max(0, Math.round(bits))
  const crackSeconds = Math.pow(2, bits - 1) / GUESSES_PER_SECOND
  const score = Math.min(100, Math.round((bits / 100) * 100))
  let stage = 0
  STAGES.forEach((s, idx) => { if (bits >= s.min) stage = idx })

  const words = findings.filter((f) => f.type === 'word').length
  const patterns = findings.filter((f) => ['sequence', 'repeat', 'year'].includes(f.type)).length
  const common = findings.some((f) => f.type === 'common')
  const uniqueRatio = new Set(pw).size / length

  const stats = {
    power: score,
    armor: Math.round((classCount / 4) * 100) > 100 ? 100 : Math.round((classCount / 4) * 100),
    stealth: common ? 0 : Math.max(0, 100 - words * 30 - patterns * 20),
    size: Math.min(100, Math.round((length / 20) * 100)),
    chaos: Math.round(uniqueRatio * Math.min(1, length / 12) * 100),
  }

  const tips = []
  if (common) tips.push('This exact password is in leaked password lists. Never use it anywhere.')
  if (length < 12) tips.push('Make it longer. Length beats complexity: 16+ characters is a good target.')
  if (words) tips.push('Dictionary words (even with @ instead of a) are the first thing attackers try.')
  if (findings.some((f) => f.type === 'sequence')) tips.push('Avoid keyboard walks and sequences like qwerty, asdf, 1234.')
  if (findings.some((f) => f.type === 'year')) tips.push('Years and birthdays are easy to guess. Leave them out.')
  if (findings.some((f) => f.type === 'repeat')) tips.push('Repeated characters (aaa, 111) add almost no strength.')
  if (classCount < 3 && length < 16) tips.push('Mix character types: lowercase, UPPERCASE, digits, symbols.')
  if (!tips.length) tips.push('Great password. Store it in a password manager and never reuse it.')

  return {
    length, classes, classCount, pool, bits, crackSeconds,
    crackText: formatDuration(crackSeconds),
    score, stage, findings, tips, stats, common, words, patterns,
  }
}

function emptyResult() {
  return {
    length: 0, classes: {}, classCount: 0, pool: 0, bits: 0, crackSeconds: 0,
    crackText: '—', score: 0, stage: 0, findings: [], tips: [], common: false, words: 0, patterns: 0,
    stats: { power: 0, armor: 0, stealth: 0, size: 0, chaos: 0 },
  }
}

// A truly random strong password using the browser's crypto API.
export function generateStrongPassword(len = 18) {
  const alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+?'
  const out = []
  const buf = new Uint32Array(len)
  crypto.getRandomValues(buf)
  for (let i = 0; i < len; i++) out.push(alphabet[buf[i] % alphabet.length])
  return out.join('')
}
