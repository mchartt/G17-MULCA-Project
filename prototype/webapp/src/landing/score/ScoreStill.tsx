import { CONFIRMED, DOT, INK, LANES, MEMBER_COLORS, MEMBERS, MILESTONE_LABEL, MILESTONE_WEEK, MUTED, PENCIL, RULE, TASKS, TIES, TODAY_WEEK, WEEKS } from "./plan";

/**
 * The board's last frame as a still SVG: the plan seen from above, with the
 * two suggestions nobody confirmed still dashed. Shown instead of the 3D scene
 * for reduced motion, missing WebGL or Save-Data. Decorative: the steps
 * beside it say the same in words.
 */
export function ScoreStill() {
  const W = 120, L = 52, x0 = 96, y0 = 76, H = 36;
  const x = (week: number) => x0 + week * W;
  const y = (lane: number) => y0 + lane * L;
  const end = x(WEEKS);
  const top = y(0) - 30, bottom = y(LANES - 1) + 30;
  const vw = end + 24, vh = bottom + 34;
  return (
    <svg className="score__still" viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true" focusable="false">
      <defs>
        <pattern id="score-dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="1.2" fill={DOT} /></pattern>
      </defs>
      <rect width={vw} height={vh} fill="#fff" />
      <rect width={vw} height={vh} fill="url(#score-dots)" />
      {Array.from({ length: LANES }, (_, l) => (
        <g key={l}>
          {l < LANES - 1 && <line x1={x(0)} x2={end} y1={y(l) + L / 2} y2={y(l) + L / 2} stroke={RULE} />}
          <circle cx={14} cy={y(l)} r="5" fill={MEMBER_COLORS[l]} />
          <text x={24} y={y(l) + 4} className="score__still-label score__still-label--strong">{MEMBERS[l]}</text>
        </g>
      ))}
      {Array.from({ length: WEEKS + 1 }, (_, w) => w !== MILESTONE_WEEK && (
        <g key={w}>
          <line x1={x(w)} x2={x(w)} y1={top} y2={bottom} stroke={RULE} />
          {w < WEEKS && <text x={x(w) + 5} y={top - 8} className="score__still-label">Week {w + 1}</text>}
        </g>
      ))}
      <rect x={x(MILESTONE_WEEK) - 1.5} y={top} width="3" height={bottom - top} fill={PENCIL} />
      <text x={x(MILESTONE_WEEK) + 6} y={top - 8} className="score__still-label" fill={PENCIL}>{MILESTONE_LABEL}</text>
      <circle cx={x(TODAY_WEEK)} cy={top - 22} r="3.5" fill="#7A68E8" />
      <text x={x(TODAY_WEEK) + 7} y={top - 18} className="score__still-label" fill="#7A68E8">Today</text>
      {TIES.map(([a, b]) => {
        const ta = TASKS.find((t) => t.id === a)!, tb = TASKS.find((t) => t.id === b)!;
        const sx = x(ta.start + ta.len), sy = y(ta.lane), ex = x(tb.start) + 4, ey = y(tb.lane), mx = (sx + ex) / 2;
        return (
          <g key={a + b}>
            <path d={`M${sx} ${sy} C${mx} ${sy} ${mx} ${ey} ${ex} ${ey}`} fill="none" stroke={PENCIL} strokeWidth="1.5" />
            <circle cx={ex} cy={ey} r="3" fill={PENCIL} />
          </g>
        );
      })}
      {TASKS.map((t) => (
        <g key={t.id}>
          <rect x={x(t.start) + 4} y={y(t.lane) - H / 2} width={t.len * W - 8} height={H} rx="6"
            fill={t.pencil ? "#fff" : CONFIRMED} stroke={PENCIL} strokeWidth={t.pencil ? 1.5 : 1} strokeDasharray={t.pencil ? "5 3" : undefined} strokeOpacity={t.pencil ? 1 : 0.35} />
          <text x={x(t.start) + 12} y={y(t.lane) - 2} className="score__still-task" fill={INK}>{t.title}</text>
          <text x={x(t.start) + 12} y={y(t.lane) + 11} className="score__still-label" fill={MUTED}>{MEMBERS[t.lane]}{t.pencil ? " · not confirmed" : ""}</text>
        </g>
      ))}
    </svg>
  );
}
