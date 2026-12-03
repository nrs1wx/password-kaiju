import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react'
import { mulberry32 } from '../lib/rng.js'

// Procedurally drawn monster.
// seed  -> decides colors, shape, eyes, horns (same password = same monster)
// stage -> 0 Egg, 1 Hatchling, 2 Beast, 3 Kaiju, 4 Titan (stronger = bigger & scarier)
// mood  -> 'idle' | 'hit' | 'dead' | 'win'

function blobPath(points) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const n = points.length
  let start = mid(points[n - 1], points[0])
  let d = `M ${start[0].toFixed(1)} ${start[1].toFixed(1)}`
  for (let i = 0; i < n; i++) {
    const p = points[i]
    const m = mid(p, points[(i + 1) % n])
    d += ` Q ${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`
  }
  return d + ' Z'
}

function buildMonster(seed, stage) {
  const rng = mulberry32(seed)
  const hue = Math.floor(rng() * 360)
  const hue2 = Math.floor((hue + 120 + rng() * 120) % 360)
  const c = {
    body: `hsl(${hue} 78% 58%)`,
    dark: `hsl(${hue} 60% 30%)`,
    belly: `hsl(${hue} 85% 82%)`,
    accent: `hsl(${hue2} 90% 62%)`,
    egg: `hsl(${hue} 45% 90%)`,
  }
  const R = [40, 42, 50, 56, 60][stage]
  const cx = 100
  const cy = 120

  const n = 7 + Math.floor(rng() * 5)
  const points = []
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 - Math.PI / 2
    const r = R * (0.84 + rng() * 0.3)
    points.push([cx + Math.cos(ang) * r * 1.06, cy + Math.sin(ang) * r * 0.94])
  }

  const eyeCount = 1 + Math.floor(rng() * (stage >= 3 ? 5 : 3))
  const spacing = Math.min(R * 0.5, (R * 1.25) / eyeCount)
  const eyeR = Math.max(5, Math.min(13, spacing * 0.42)) * (eyeCount === 1 ? 1.7 : 1)
  const eyes = Array.from({ length: eyeCount }, (_, k) => ({
    x: cx + (k - (eyeCount - 1) / 2) * spacing,
    y: cy - R * 0.32 + (rng() * 6 - 3) - (eyeCount > 3 && k % 2 ? 8 : 0),
    r: eyeR * (0.85 + rng() * 0.3),
  }))

  const hornRoll = Math.floor(rng() * 2)
  const hornPairs = [0, hornRoll, 1, 1 + hornRoll, 2 + hornRoll][stage]
  const horns = []
  for (let j = 0; j < hornPairs; j++) {
    const off = R * 0.3 + j * R * 0.28
    const h = 12 + stage * 5 + rng() * 8
    const lean = 4 + rng() * 8
    for (const side of [-1, 1]) {
      const bx = cx + side * off
      const by = cy - R * 0.78 + j * 6
      horns.push(`M ${bx - 7} ${by + 6} Q ${bx + side * lean * 0.3} ${by - h * 0.6} ${bx + side * lean} ${by - h} Q ${bx + side * 2} ${by - h * 0.4} ${bx + 7} ${by + 6} Z`)
    }
  }

  const spikes = []
  if (stage >= 2) {
    const count = 5 + Math.floor(rng() * 4) + stage
    for (let k = 0; k < count; k++) {
      const ang = (-160 + (k / (count - 1)) * 140) * (Math.PI / 180)
      const bx = cx + Math.cos(ang) * R * 0.98
      const by = cy + Math.sin(ang) * R * 0.92
      const tx = cx + Math.cos(ang) * (R * 1.2 + stage * 3)
      const ty = cy + Math.sin(ang) * (R * 1.14 + stage * 3)
      const px = -Math.sin(ang) * 7
      const py = Math.cos(ang) * 7
      spikes.push(`M ${bx + px} ${by + py} L ${tx} ${ty} L ${bx - px} ${by - py} Z`)
    }
  }

  const spots = Array.from({ length: 3 + Math.floor(rng() * 4) }, () => ({
    x: cx + (rng() - 0.5) * R * 1.3,
    y: cy + (rng() - 0.2) * R * 0.9,
    r: 3 + rng() * 6,
  }))

  const teeth = stage >= 2 ? 2 + stage * 2 : stage === 1 ? 1 : 0
  return { c, R, cx, cy, body: blobPath(points), eyes, horns, spikes, spots, teeth }
}

const Monster = forwardRef(function Monster({ seed = 1, stage = 0, mood = 'idle', track = false, size = 260, label }, ref) {
  const m = useMemo(() => buildMonster(seed, stage), [seed, stage])
  const uid = useId().replace(/:/g, '')
  const wrap = useRef(null)
  const [look, setLook] = useState({ x: 0, y: 0 })

  // Pupils follow the mouse / finger.
  useEffect(() => {
    if (!track) return
    let frame = 0
    const onMove = (e) => {
      const pt = e.touches ? e.touches[0] : e
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const el = wrap.current
        if (!el) return
        const r = el.getBoundingClientRect()
        const dx = pt.clientX - (r.left + r.width / 2)
        const dy = pt.clientY - (r.top + r.height / 2)
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, d / 200)
        setLook({ x: (dx / d) * k, y: (dy / d) * k })
      })
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('touchmove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('touchmove', onMove)
    }
  }, [track])

  const { c, R, cx, cy } = m
  const dead = mood === 'dead'
  const hurt = mood === 'hit'
  const mouthY = cy + R * 0.28

  const eyesSvg = m.eyes.map((e, i) => {
    if (dead) {
      const s = e.r * 0.7
      return (
        <g key={i} stroke="#15121f" strokeWidth="3" strokeLinecap="round">
          <line x1={e.x - s} y1={e.y - s} x2={e.x + s} y2={e.y + s} />
          <line x1={e.x + s} y1={e.y - s} x2={e.x - s} y2={e.y + s} />
        </g>
      )
    }
    if (hurt) {
      return <path key={i} d={`M ${e.x - e.r} ${e.y - 3} L ${e.x} ${e.y + 2} L ${e.x + e.r} ${e.y - 3}`} stroke="#15121f" strokeWidth="3" fill="none" strokeLinecap="round" />
    }
    const pr = e.r * 0.48
    const max = e.r - pr - 1
    return (
      <g key={i}>
        <circle cx={e.x} cy={e.y} r={e.r} fill="#fff" stroke="#15121f" strokeWidth="2.5" />
        <circle cx={e.x + look.x * max} cy={e.y + look.y * max} r={pr} fill="#15121f" />
        <circle cx={e.x + look.x * max - pr * 0.35} cy={e.y + look.y * max - pr * 0.35} r={pr * 0.3} fill="#fff" />
      </g>
    )
  })

  let mouth
  if (dead) {
    mouth = <path d={`M ${cx - R * 0.3} ${mouthY + 6} Q ${cx} ${mouthY - 6} ${cx + R * 0.3} ${mouthY + 6}`} stroke="#15121f" strokeWidth="3" fill="none" strokeLinecap="round" />
  } else if (stage < 2) {
    const w = R * 0.32
    mouth = (
      <g>
        <path d={`M ${cx - w} ${mouthY + (stage === 0 ? 0 : 4)} Q ${cx} ${mouthY + (hurt ? -6 : stage === 0 ? 2 : 10)} ${cx + w} ${mouthY + (stage === 0 ? 0 : 4)}`} stroke="#15121f" strokeWidth="3" fill="none" strokeLinecap="round" />
        {m.teeth === 1 && <path d={`M ${cx - 3} ${mouthY + 6} L ${cx} ${mouthY + 12} L ${cx + 3} ${mouthY + 6}`} fill="#fff" stroke="#15121f" strokeWidth="1.5" />}
      </g>
    )
  } else {
    const w = R * 0.55
    const h = R * (hurt ? 0.45 : 0.32)
    const teeth = []
    for (let t = 0; t < m.teeth; t++) {
      const tx = cx - w * 0.85 + (t + 0.5) * ((w * 1.7) / m.teeth)
      const tw = (w * 1.7) / m.teeth / 2
      teeth.push(<path key={t} d={`M ${tx - tw} ${mouthY - 1} L ${tx} ${mouthY + 7 + (t % 2) * 3} L ${tx + tw} ${mouthY - 1} Z`} fill="#fff" stroke="#15121f" strokeWidth="1.2" />)
    }
    mouth = (
      <g>
        <path d={`M ${cx - w} ${mouthY - 2} Q ${cx} ${mouthY + h * 2.2} ${cx + w} ${mouthY - 2} Z`} fill="#2a0f24" stroke="#15121f" strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx={cx} cy={mouthY + h * 0.95} rx={w * 0.35} ry={h * 0.4} fill="#ff5f8f" />
        {teeth}
      </g>
    )
  }

  return (
    <div ref={wrap} className={`monster mood-${mood} stage-${stage}`} style={{ width: size, maxWidth: '100%' }} aria-label={label} role="img">
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
        <defs>
          <radialGradient id={`aura-${uid}`}>
            <stop offset="0%" stopColor={c.accent} stopOpacity="0.55" />
            <stop offset="100%" stopColor={c.accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        {stage >= 3 && !dead && <circle className="aura" cx={cx} cy={cy - 6} r={R * 1.65} fill={`url(#aura-${uid})`} />}
        <ellipse cx={cx} cy={cy + R + 8} rx={R * 0.95} ry={7} fill="#000" opacity="0.28" />

        <g className="monster-body">
          {stage === 0 ? (
            <g>
              <ellipse cx={cx} cy={cy + 6} rx={38} ry={50} fill={c.egg} stroke="#15121f" strokeWidth="3" />
              {m.spots.map((s, i) => <circle key={i} cx={cx + (s.x - cx) * 0.55} cy={cy + 6 + (s.y - cy) * 0.6} r={s.r * 0.9} fill={c.body} opacity="0.85" />)}
              <path d={`M ${cx - 38} ${cy - 4} L ${cx - 24} ${cy - 14} L ${cx - 12} ${cy - 2} L ${cx} ${cy - 16} L ${cx + 12} ${cy - 3} L ${cx + 24} ${cy - 15} L ${cx + 38} ${cy - 4}`} fill="none" stroke="#15121f" strokeWidth="3" strokeLinejoin="round" />
              <path d={`M ${cx - 36} ${cy - 3} L ${cx - 24} ${cy - 12} L ${cx - 12} ${cy} L ${cx} ${cy - 14} L ${cx + 12} ${cy - 1} L ${cx + 24} ${cy - 13} L ${cx + 36} ${cy - 3} L ${cx + 30} ${cy + 6} L ${cx - 30} ${cy + 6} Z`} fill="#15121f" />
              {(dead ? [] : m.eyes.slice(0, 2)).map((e, i, arr) => {
                const ex = cx + (arr.length === 1 ? 0 : i === 0 ? -11 : 11)
                return (
                  <g key={i}>
                    <circle cx={ex} cy={cy - 1} r={5} fill="#fff" />
                    {!hurt && <circle cx={ex + look.x * 2} cy={cy - 1 + look.y * 1.5} r={2.4} fill="#15121f" />}
                  </g>
                )
              })}
            </g>
          ) : (
            <g>
              {m.spikes.map((d, i) => <path key={i} d={d} fill={c.dark} stroke="#15121f" strokeWidth="2" strokeLinejoin="round" />)}
              {m.horns.map((d, i) => <path key={i} d={d} fill={c.accent} stroke="#15121f" strokeWidth="2.5" strokeLinejoin="round" />)}
              <ellipse cx={cx - R * 0.5} cy={cy + R * 0.88} rx={R * 0.3} ry={R * 0.16} fill={c.dark} stroke="#15121f" strokeWidth="2.5" />
              <ellipse cx={cx + R * 0.5} cy={cy + R * 0.88} rx={R * 0.3} ry={R * 0.16} fill={c.dark} stroke="#15121f" strokeWidth="2.5" />
              <ellipse className="arm arm-l" cx={cx - R * 1.02} cy={cy + R * 0.15} rx={R * 0.17} ry={R * 0.3} fill={c.body} stroke="#15121f" strokeWidth="2.5" transform={`rotate(25 ${cx - R * 1.02} ${cy + R * 0.15})`} />
              <ellipse className="arm arm-r" cx={cx + R * 1.02} cy={cy + R * 0.15} rx={R * 0.17} ry={R * 0.3} fill={c.body} stroke="#15121f" strokeWidth="2.5" transform={`rotate(-25 ${cx + R * 1.02} ${cy + R * 0.15})`} />
              <path d={m.body} fill={c.body} stroke="#15121f" strokeWidth="3" strokeLinejoin="round" />
              <ellipse cx={cx} cy={cy + R * 0.35} rx={R * 0.55} ry={R * 0.42} fill={c.belly} opacity="0.85" />
              {m.spots.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={c.dark} opacity="0.22" />)}
              {eyesSvg}
              {mouth}
              {stage === 4 && (
                <path d={`M ${cx - 22} ${cy - R - 2} L ${cx - 26} ${cy - R - 26} L ${cx - 11} ${cy - R - 12} L ${cx} ${cy - R - 32} L ${cx + 11} ${cy - R - 12} L ${cx + 26} ${cy - R - 26} L ${cx + 22} ${cy - R - 2} Z`} fill="#ffd23d" stroke="#15121f" strokeWidth="2.5" strokeLinejoin="round" />
              )}
            </g>
          )}
        </g>
      </svg>
    </div>
  )
})

export default Monster
