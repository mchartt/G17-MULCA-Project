import { INK, LANES, MEMBER_COLORS, MILESTONE_WEEK, PENCIL, RULE, SHEET, TASKS, TIES, TODAY_WEEK, WEEKS } from "./plan";

/**
 * The score's last frame as a still SVG: the plan seen from above, with the
 * two proposals still dashed, in violet. Shown instead of the 3D scene when the
 * visitor asks for reduced motion, when WebGL is missing, or on Save-Data.
 * Decorative: the list of beats beside it says the same in words.
 */
export function ScoreStill() {
  const W = 100, L = 34, x0 = 40, y0 = 46;
  const x = (week: number) => x0 + week * W;
  const y = (lane: number) => y0 + lane * L;
  const end = x(WEEKS);
  const top = y(0) - 16, bottom = y(LANES - 1) + 16;
  return (
    <svg className="score__still" viewBox={`0 0 ${end + 50} ${bottom + 40}`} aria-hidden="true" focusable="false">
      <rect x="0" y="0" width={end + 50} height={bottom + 40} fill={SHEET} />
      {Array.from({ length: LANES }, (_, l) => (
        <g key={l}>
          <line x1={x(0)} x2={end} y1={y(l)} y2={y(l)} stroke={RULE} strokeWidth="1" />
          <circle cx={x0 - 14} cy={y(l)} r="4" fill={MEMBER_COLORS[l]} />
        </g>
      ))}
      {Array.from({ length: WEEKS + 1 }, (_, w) => w !== MILESTONE_WEEK && (
        <g key={w}>
          <line x1={x(w)} x2={x(w)} y1={top} y2={bottom} stroke={RULE} strokeWidth="1" />
          {w < WEEKS && <text x={x(w) + 4} y={top - 8} className="score__still-label">W{w + 1}</text>}
        </g>
      ))}
      <rect x={x(MILESTONE_WEEK) - 8} y={top} width="2" height={bottom - top} fill={INK} />
      <rect x={x(MILESTONE_WEEK) - 3} y={top} width="6" height={bottom - top} fill={INK} />
      <circle cx={x(MILESTONE_WEEK) + 18} cy={y(2)} r="5" fill={PENCIL} />
      <text x={x(MILESTONE_WEEK) - 8} y={top - 8} className="score__still-label score__still-label--strong">Demo · 2 Dec</text>
      <line x1={x(TODAY_WEEK)} x2={x(TODAY_WEEK)} y1={top - 4} y2={bottom + 12} stroke={PENCIL} strokeWidth="1.5" />
      <text x={x(TODAY_WEEK) + 4} y={bottom + 26} className="score__still-label" fill={PENCIL}>Today</text>
      {TIES.map(([a, b]) => {
        const ta = TASKS.find((t) => t.id === a)!, tb = TASKS.find((t) => t.id === b)!;
        const sx = x(ta.start + ta.len), sy = y(ta.lane), ex = x(tb.start) + 4, ey = y(tb.lane);
        return <path key={a + b} d={`M${sx} ${sy} Q${(sx + ex) / 2} ${Math.min(sy, ey) - 26} ${ex} ${ey}`} fill="none" stroke={INK} strokeWidth="1" opacity=".7" />;
      })}
      {TASKS.map((t) => (
        <g key={t.id}>
          <rect x={x(t.start) + 3} y={y(t.lane) - 9} width={t.len * W - 6} height="18" rx="3"
            fill={t.pencil ? SHEET : INK} stroke={t.pencil ? PENCIL : "none"} strokeWidth="1.5" strokeDasharray={t.pencil ? "5 3" : undefined} />
          {!t.pencil && <rect x={x(t.start) + 3} y={y(t.lane) - 9} width="5" height="18" rx="1" fill={MEMBER_COLORS[t.lane]} />}
        </g>
      ))}
    </svg>
  );
}
