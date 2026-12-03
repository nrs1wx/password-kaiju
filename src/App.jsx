import { useEffect, useMemo, useRef, useState } from 'react'
import Monster from './components/Monster.jsx'
import { analyzePassword, generateStrongPassword, STAGES } from './lib/analyze.js'
import { ATTACKERS, monsterName, planBattle } from './lib/battle.js'
import { hashString } from './lib/rng.js'

const ZOO_KEY = 'password-kaiju-zoo-v1'
const EXAMPLES = ['password123', 'qwerty2006', 'Tr0ub4dor&3', 'correct horse battery staple', 'Almaty2007!']

function loadZoo() {
  try {
    const raw = localStorage.getItem(ZOO_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}
function saveZoo(list) {
  try { localStorage.setItem(ZOO_KEY, JSON.stringify(list)) } catch { /* storage blocked: zoo just won't persist */ }
}

const STAT_LABELS = [
  ['power', 'Power', 'Total strength (entropy)'],
  ['armor', 'Armor', 'Mix of character types'],
  ['stealth', 'Stealth', 'Free of words & patterns'],
  ['size', 'Size', 'Length'],
  ['chaos', 'Chaos', 'Unique characters'],
]

const FINDING_LABEL = { common: 'Leaked password', word: 'Dictionary word', sequence: 'Keyboard / sequence', repeat: 'Repeated chars', year: 'Year' }

export default function App() {
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [battle, setBattle] = useState(null)
  const [zoo, setZoo] = useState(loadZoo)
  const [toast, setToast] = useState('')
  const svgRef = useRef(null)

  const a = useMemo(() => analyzePassword(pw), [pw])
  const seed = useMemo(() => hashString(pw || 'egg'), [pw])
  const { name, title } = monsterName(seed, a.stage)
  const stageInfo = STAGES[a.stage]
  const empty = pw.length === 0

  // Battle loop: one attack every ~1.6s
  useEffect(() => {
    if (!battle || battle.done) return
    const t = setTimeout(() => {
      setBattle((b) => {
        if (!b) return b
        const next = b.step + 1
        if (next >= b.plan.attacks.length) return { ...b, done: true, current: null }
        const atk = b.plan.attacks[next]
        return { ...b, step: next, hp: atk.hpAfter, current: atk, log: [...b.log, atk] }
      })
    }, battle.step < 0 ? 500 : 1700)
    return () => clearTimeout(t)
  }, [battle])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const updatePw = (v) => { setPw(v); setBattle(null) }
  const startBattle = () => setBattle({ plan: planBattle(a), step: -1, hp: 100, log: [], current: null, done: false })

  const mood = !battle
    ? 'idle'
    : battle.done
      ? (battle.hp > 0 ? 'win' : 'dead')
      : battle.current && battle.current.damage > 0 ? 'hit' : 'idle'

  const addToZoo = () => {
    const entry = { id: Date.now(), seed, stage: a.stage, name, title, bits: a.bits, survived: battle?.done ? battle.hp > 0 : null, hp: battle?.done ? battle.hp : null }
    // We store only the monster's seed and stats — never the password itself.
    const list = [entry, ...zoo.filter((z) => z.seed !== seed)].slice(0, 24)
    setZoo(list)
    saveZoo(list)
    setToast(`${name} moved into the Zoo!`)
  }
  const removeFromZoo = (id) => {
    const list = zoo.filter((z) => z.id !== id)
    setZoo(list)
    saveZoo(list)
  }

  const downloadCard = () => {
    const svg = svgRef.current
    if (!svg) return
    const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${name}.svg`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const summon = () => {
    updatePw(generateStrongPassword())
    setShow(true)
    setToast('A Titan answers your call…')
  }

  const copyPw = async () => {
    try {
      await navigator.clipboard.writeText(pw)
      setToast('Password copied')
    } catch {
      setToast('Could not copy')
    }
  }

  const running = battle && !battle.done
  const hp = battle ? battle.hp : 100

  return (
    <div className="app">
      <header className="top">
        <div className="logo" aria-label="Password Kaiju">
          <span className="logo-a">PASSWORD</span>
          <span className="logo-b">KAIJU</span>
        </div>
        <p className="tagline">Your password hatches a monster. Then four hackers try to kill it.</p>
      </header>

      <main className="grid">
        {/* LEFT: input + analysis */}
        <section className="panel lab">
          <h2 className="panel-title"><span className="num">01</span> Feed the egg</h2>
          <label htmlFor="pw" className="sr-only">Password</label>
          <div className="pw-row">
            <input
              id="pw"
              type={show ? 'text' : 'password'}
              value={pw}
              onChange={(e) => updatePw(e.target.value)}
              placeholder="type a password…"
              autoComplete="off"
              spellCheck="false"
              disabled={running}
            />
            <button className="icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} title={show ? 'Hide' : 'Show'}>
              {show ? '🙈' : '👁️'}
            </button>
            {!empty && (
              <button className="icon-btn" onClick={copyPw} aria-label="Copy password" title="Copy">📋</button>
            )}
          </div>
          <p className="privacy">🔒 Never leaves your browser. No servers, no logging.</p>

          <div className="chips">
            <span className="chips-label">Try:</span>
            {EXAMPLES.map((ex) => (
              <button key={ex} className="chip" onClick={() => { updatePw(ex); setShow(true) }} disabled={running}>{ex}</button>
            ))}
            <button className="chip chip-titan" onClick={summon} disabled={running}>🎲 Summon a Titan</button>
          </div>

          <div className="meter" aria-hidden={empty}>
            <div className="meter-top">
              <span>Strength</span>
              <strong>{a.bits} bits</strong>
            </div>
            <div className="meter-track">
              {STAGES.map((s, i) => (
                <div key={s.key} className={`meter-seg ${a.bits >= s.min && !empty ? 'on' : ''} seg-${i}`} />
              ))}
            </div>
            <div className="meter-labels">
              {STAGES.map((s, i) => <span key={s.key} className={i === a.stage && !empty ? 'cur' : ''}>{s.name}</span>)}
            </div>
          </div>

          <div className="crack">
            <span className="crack-label">Offline GPU rig (10 billion guesses/sec) needs:</span>
            <span className="crack-time">{empty ? '—' : a.crackText}</span>
          </div>

          <div className="stats">
            {STAT_LABELS.map(([k, label, hint]) => (
              <div className="stat" key={k} title={hint}>
                <span className="stat-name">{label}</span>
                <div className="stat-bar"><div className={`stat-fill fill-${k}`} style={{ width: `${a.stats[k]}%` }} /></div>
                <span className="stat-val">{a.stats[k]}</span>
              </div>
            ))}
          </div>

          {a.findings.length > 0 && (
            <div className="findings">
              <h3>Weak spots found</h3>
              <ul>
                {a.findings.map((f, i) => (
                  <li key={i} className={`finding f-${f.type}`}>
                    <span className="f-tag">{FINDING_LABEL[f.type]}</span>
                    <code>{f.text}</code>
                    {f.leet && <span className="f-note">leetspeak spotted</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {a.tips.length > 0 && (
            <div className="tips">
              <h3>How to evolve it</h3>
              <ul>{a.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          )}
        </section>

        {/* RIGHT: monster + battle */}
        <section className="panel arena">
          <h2 className="panel-title"><span className="num">02</span> The arena</h2>
          <div className={`stage-box ${running ? 'fighting' : ''} ${battle?.done && battle.hp === 0 ? 'ko' : ''}`}>
            <div className="sky" />
            <div className="city" />
            <div className="hp">
              <span className="hp-label">HP</span>
              <div className="hp-track"><div className="hp-fill" style={{ width: `${hp}%`, background: hp > 50 ? 'var(--lime)' : hp > 20 ? 'var(--amber)' : 'var(--pink)' }} /></div>
              <span className="hp-val">{hp}</span>
            </div>

            <div className="monster-slot" key={battle?.current && battle.current.damage > 0 ? `hit-${battle.step}` : 'still'}>
              <Monster ref={svgRef} seed={seed} stage={empty ? 0 : a.stage} mood={mood} track size={270} label={`${name}, a ${stageInfo.name}`} />
            </div>

            {battle?.current && !battle.done && (
              <div className="attacker" key={`atk-${battle.step}`} style={{ '--c': ATTACKERS[battle.current.who].color }}>
                <span className="attacker-emoji">{ATTACKERS[battle.current.who].emoji}</span>
                <span className="attacker-name">{ATTACKERS[battle.current.who].name}</span>
                {battle.current.damage > 0
                  ? <span className="dmg">-{battle.current.damage}</span>
                  : <span className="miss">MISS</span>}
              </div>
            )}

            {battle?.done && (
              <div className={`verdict ${battle.hp > 0 ? 'win' : 'lose'}`}>
                {battle.hp > 0 ? 'SURVIVED!' : 'CRACKED!'}
              </div>
            )}
            {battle?.done && battle.hp > 0 && (
              <div className="confetti" aria-hidden="true">
                {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--i': i }} />)}
              </div>
            )}
          </div>

          <div className="nameplate">
            <div>
              <div className="mon-name">{empty ? 'Mystery Egg' : name}</div>
              <div className="mon-title">{empty ? 'type something to hatch it' : `${title} · ${stageInfo.name}`}</div>
            </div>
            <span className={`stage-badge sb-${a.stage}`}>{empty ? '?' : stageInfo.name}</span>
          </div>

          <div className="actions">
            <button className="btn btn-fight" onClick={startBattle} disabled={empty || running}>
              {running ? 'Battle in progress…' : battle?.done ? '⚔️ Fight again' : '⚔️ Send the hackers'}
            </button>
            <button className="btn" onClick={addToZoo} disabled={empty || running}>🏠 Save to Zoo</button>
            <button className="btn" onClick={downloadCard} disabled={empty}>⬇️ SVG</button>
          </div>

          <div className="log" aria-live="polite">
            {!battle && (
              <div className="roster">
                {Object.entries(ATTACKERS).map(([k, v]) => (
                  <div key={k} className="roster-item" style={{ '--c': v.color }}>
                    <span className="roster-emoji">{v.emoji}</span>
                    <div><strong>{v.name}</strong><small>{v.skill}</small></div>
                  </div>
                ))}
              </div>
            )}
            {battle?.log.map((l, i) => (
              <div key={i} className="log-line" style={{ '--c': ATTACKERS[l.who].color }}>
                <span className="log-emoji">{ATTACKERS[l.who].emoji}</span>
                <div>
                  <strong>{ATTACKERS[l.who].name}</strong>
                  <span className={l.damage ? 'log-dmg' : 'log-miss'}>{l.damage ? ` −${l.damage} HP` : ' miss'}</span>
                  <p>{l.text}</p>
                </div>
              </div>
            ))}
            {battle?.done && (
              <div className={`result ${battle.hp > 0 ? 'win' : 'lose'}`}>
                {battle.hp > 0
                  ? `${name} survived all four hackers with ${battle.hp} HP left.`
                  : `${name} was defeated by the ${ATTACKERS[battle.plan.killer].name}. Check “How to evolve it”.`}
              </div>
            )}
          </div>
        </section>
      </main>

      <section className="panel zoo">
        <h2 className="panel-title"><span className="num">03</span> Monster Zoo <span className="zoo-count">{zoo.length}</span></h2>
        {zoo.length === 0 ? (
          <p className="zoo-empty">No monsters yet. Hatch one, send the hackers, then press “Save to Zoo”. Only the monster is saved, never the password.</p>
        ) : (
          <div className="zoo-grid">
            {zoo.map((z) => (
              <div className="zoo-card" key={z.id}>
                <button className="zoo-x" onClick={() => removeFromZoo(z.id)} aria-label={`Release ${z.name}`}>×</button>
                <Monster seed={z.seed} stage={z.stage} mood={z.survived === false ? 'dead' : 'idle'} size={130} label={z.name} />
                <div className="zoo-name">{z.name}</div>
                <div className="zoo-meta">{STAGES[z.stage].name} · {z.bits} bits</div>
                <div className={`zoo-badge ${z.survived === true ? 'ok' : z.survived === false ? 'bad' : ''}`}>
                  {z.survived === true ? `Survived · ${z.hp} HP` : z.survived === false ? 'Cracked' : 'Untested'}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <footer className="foot">
        Built 100% with AI · Estimates assume an offline attack at 10¹⁰ guesses/sec. Real attacks vary. Use a password manager.
      </footer>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
