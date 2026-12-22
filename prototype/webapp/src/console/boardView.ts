// Where the jam board is looked at from: pure sums over a pan and a zoom, so
// they are tested without a browser. A point p of the canvas is seen at
// `x + p.x * zoom`, `y + p.y * zoom` in the board.
export type Point = { x: number; y: number };
export type View = { x: number; y: number; zoom: number };
export type Box = { left: number; top: number; right: number; bottom: number };
export type Size = { width: number; height: number };

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;
/** Opening the board never makes the notes smaller than this: what does not fit is reached by dragging. */
export const READABLE_ZOOM = 0.5;
const MARGIN = 32;
/** Room for the controls that float at the bottom. */
const CONTROLS = 72;
/** What always stays in sight of the notes, however far the board is dragged. */
const IN_SIGHT = 96;

const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value));

/** The board cannot be lost: a strip of the notes stays inside it. */
export function keepInSight(view: View, notes: Box, board: Size): View {
  if (!board.width || !board.height) return view;
  return {
    zoom: view.zoom,
    x: between(IN_SIGHT - notes.right * view.zoom, view.x, board.width - IN_SIGHT - notes.left * view.zoom),
    y: between(IN_SIGHT - notes.bottom * view.zoom, view.y, board.height - IN_SIGHT - notes.top * view.zoom),
  };
}

/** Where a dragged note may go: anywhere the board shows, with its middle inside, so it can always be taken back. */
export function insideBoard(note: Point, noteSize: Size, view: View, board: Size): Point {
  if (!board.width || !board.height) return note;
  const along = (at: number, size: number, offset: number, room: number) =>
    between(-offset / view.zoom - size / 2, at, (room - offset) / view.zoom - size / 2);
  return { x: along(note.x, noteSize.width, view.x, board.width), y: along(note.y, noteSize.height, view.y, board.height) };
}

/** Is a part of the notes outside the board? Then "Center" is worth pressing. */
export function outOfSight(view: View, notes: Box, board: Size): boolean {
  if (!board.width || !board.height) return false;
  return view.x + notes.left * view.zoom < 0 || view.y + notes.top * view.zoom < 0
    || view.x + notes.right * view.zoom > board.width || view.y + notes.bottom * view.zoom > board.height;
}

/** Zoomed by `factor` with the point under the pointer (board coordinates) staying where it is. */
export function zoomAt(view: View, at: Point, factor: number): View {
  const zoom = between(MIN_ZOOM, view.zoom * factor, MAX_ZOOM);
  const ratio = zoom / view.zoom;
  return { zoom, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio };
}

/** All the notes in the middle of the board, never larger than life; from the top left when they do not fit at `smallest`. */
export function fitView(notes: Box, board: Size, smallest = MIN_ZOOM): View {
  const room = { width: board.width - 2 * MARGIN, height: board.height - MARGIN - CONTROLS };
  const size = { width: notes.right - notes.left, height: notes.bottom - notes.top };
  const zoom = between(smallest, Math.min(room.width / size.width, room.height / size.height), 1);
  const spare = (space: number, taken: number) => MARGIN + Math.max(0, (space - taken * zoom) / 2);
  return { zoom, x: spare(room.width, size.width) - notes.left * zoom, y: spare(room.height, size.height) - notes.top * zoom };
}

/** How much one turn of the wheel, or one step of a pinch on a trackpad, zooms: the same on every mouse. */
export function wheelFactor(deltaY: number, deltaMode: number): number {
  return Math.exp(-between(-18, deltaMode === 0 ? deltaY : deltaY * 16, 18) * 0.01);
}
