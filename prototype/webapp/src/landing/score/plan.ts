/**
 * The sample plan the landing's score draws (3D scene and its still SVG).
 * Five members are the five lines of the staff, weeks are bars, the demo is a
 * double barline. Every task is drawn as a block on its owner's line; a
 * "pencil" task is a proposal Cadence made that nobody has confirmed yet, so
 * it stays red and dashed even at the end: the picture never pretends the
 * group agreed to everything.
 *
 * Sample data, written for the landing. No real group, no real numbers.
 */
export type ScoreTask = {
  id: string;
  lane: number;      // 0..4, the member
  start: number;     // in weeks from the left edge of the plan
  len: number;       // in weeks
  pencil?: boolean;  // still a proposal at the end
};

export const LANES = 5;
export const WEEKS = 8;
/** The demo milestone sits at the end of week 7. */
export const MILESTONE_WEEK = 7;
/** "Today": where the group is in the plan. */
export const TODAY_WEEK = 3.4;

export const TASKS: ScoreTask[] = [
  { id: "brief", lane: 0, start: 0.15, len: 1.3 },
  { id: "research", lane: 1, start: 0.3, len: 2.1 },
  { id: "personas", lane: 3, start: 0.6, len: 1.6 },
  { id: "api", lane: 2, start: 1.2, len: 2.5 },
  { id: "flows", lane: 4, start: 1.7, len: 1.4 },
  { id: "wire", lane: 0, start: 1.9, len: 1.9 },
  { id: "dash", lane: 2, start: 3.95, len: 1.6 },
  { id: "testplan", lane: 1, start: 2.8, len: 1.4, pencil: true },
  { id: "proto", lane: 3, start: 2.6, len: 2.6 },
  { id: "tests", lane: 1, start: 4.5, len: 1.5 },
  { id: "copy", lane: 4, start: 3.5, len: 1.8 },
  { id: "report", lane: 0, start: 4.2, len: 2.3, pencil: true },
  { id: "polish", lane: 3, start: 5.5, len: 1.3 },
  { id: "slides", lane: 4, start: 5.6, len: 1.2 },
];

/** What waits on what: the ties drawn between blocks. */
export const TIES: [string, string][] = [
  ["api", "dash"],
  ["research", "testplan"],
  ["testplan", "tests"],
  ["personas", "proto"],
  ["proto", "polish"],
];

/** The members' colours, in lane order: --m1..--m5 of tokens.css. */
export const MEMBER_COLORS = ["#B84E00", "#0072B2", "#00785A", "#A8477F", "#7A5F00"];
export const PAPER = "#F6F7F9";
export const SHEET = "#FFFFFF";
export const INK = "#15181E";
export const PENCIL = "#6140E8";
export const RULE = "#C9CFDA";
