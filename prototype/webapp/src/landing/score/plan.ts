/**
 * The sample plan the landing's board draws (3D scene and its still SVG).
 * A group preparing a research project and its oral presentation: five
 * members, one row each, weeks as columns, the presentation as the end line.
 * Each task starts as the chat message it came from, lands on its owner's
 * row as a dashed suggestion, then a member confirms it. Two stay dashed:
 * nobody confirmed them yet, and the picture does not pretend otherwise.
 *
 * Sample data, written for the landing. No real group.
 */
export type ScoreTask = {
  id: string;
  title: string;     // written on the sticky once it lands
  message: string;   // the chat line it came from, shown while it floats
  lane: number;      // 0..4, the member
  start: number;     // in weeks from the left edge of the plan
  len: number;       // in weeks
  pencil?: boolean;  // still a suggestion at the end
};

export const MEMBERS = ["Marco", "Sara", "Lea", "Tom", "Ada"];
export const LANES = MEMBERS.length;
export const WEEKS = 7;
/** The presentation is at the end of week 6. */
export const MILESTONE_WEEK = 6;
export const MILESTONE_LABEL = "Presentation · 2 Dec";
/** "Today": where the group is in the plan. */
export const TODAY_WEEK = 2.5;

export const TASKS: ScoreTask[] = [
  { id: "papers", title: "Read the papers", message: "“I'll read the papers”", lane: 0, start: 0.1, len: 1.8 },
  { id: "survey", title: "Draft the survey", message: "“I can draft the survey”", lane: 1, start: 0.1, len: 1.8 },
  { id: "room", title: "Book a rehearsal room", message: "“Who books a room?”", lane: 3, start: 0.1, len: 1.8, pencil: true },
  { id: "outline", title: "Outline the talk", message: "“Who does the outline?”", lane: 4, start: 0.1, len: 1.8 },
  { id: "summary", title: "Literature summary", message: "“Summary by Thursday”", lane: 0, start: 2.1, len: 1.8 },
  { id: "run", title: "Run the survey", message: "“I'll send it out”", lane: 2, start: 2.1, len: 1.8 },
  { id: "intro", title: "Intro slides", message: "“I'll do the intro”", lane: 1, start: 4.1, len: 1.8 },
  { id: "charts", title: "Results charts", message: "“Charts after the survey”", lane: 2, start: 4.1, len: 1.8 },
  { id: "rehearse", title: "Rehearse the talk", message: "“Rehearsal on Friday?”", lane: 3, start: 4.1, len: 1.8 },
  { id: "slides", title: "Final slides", message: "“Let's merge the slides”", lane: 4, start: 4.1, len: 1.8, pencil: true },
];

/**
 * What waits on what: the connectors drawn between stickies. Every task
 * starts on a week (plus a margin) and ends before the next, so a connector
 * runs in the gap between two weeks and never crosses a sticky.
 */
export const TIES: [string, string][] = [
  ["papers", "summary"],
  ["survey", "run"],
  ["summary", "intro"],
  ["run", "charts"],
  ["run", "slides"],
];

/** The members' colours, in row order: --m1..--m5 of tokens.css. */
export const MEMBER_COLORS = ["#B84E00", "#0072B2", "#00785A", "#A8477F", "#7A5F00"];
/** Palette of the board: white, lavender, violet (brand.css). */
export const PAPER = "#FFFFFF";
export const SHEET = "#FFFFFF";
export const DOT = "#D9D2FB";       // the board's dot grid
export const INK = "#2A2066";       // text on the stickies (--brand-night)
export const PENCIL = "#6C5CE7";    // a suggestion: dashed violet (--brand-violet)
export const CONFIRMED = "#E4DEFF"; // a confirmed sticky: lavender
export const RULE = "#E9E5FF";      // row and week lines (--brand-mist)
export const MUTED = "#6E66A0";     // week labels, owners
