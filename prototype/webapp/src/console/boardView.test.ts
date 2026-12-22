import { fitView, keepInSight, MAX_ZOOM, MIN_ZOOM, READABLE_ZOOM, wheelFactor, zoomAt } from "./boardView";

const board = { width: 1000, height: 600 };

test("zooming keeps what is under the pointer where it is, and stops at the limits", () => {
  const view = { x: 40, y: -20, zoom: 0.8 };
  const at = { x: 300, y: 200 };
  const under = (v: typeof view) => [(at.x - v.x) / v.zoom, (at.y - v.y) / v.zoom];
  const closer = zoomAt(view, at, 1.5);
  expect(closer.zoom).toBeCloseTo(1.2);
  expect(under(closer)[0]).toBeCloseTo(under(view)[0]!);
  expect(under(closer)[1]).toBeCloseTo(under(view)[1]!);
  const most = zoomAt(view, at, 100);
  expect(most.zoom).toBe(MAX_ZOOM);
  expect(zoomAt(most, at, 2)).toEqual(most); // at the limit nothing slides
  expect(zoomAt(view, at, 0.001).zoom).toBe(MIN_ZOOM);
});

test("fit puts the notes in the middle, and starts from the first ones when they cannot be read all together", () => {
  const few = fitView({ left: 100, top: 100, right: 300, bottom: 200 }, board);
  expect(few.zoom).toBe(1);
  expect(few.x + 200).toBeCloseTo(500);
  const many = { left: 40, top: 40, right: 4040, bottom: 300 };
  expect(fitView(many, board, READABLE_ZOOM)).toMatchObject({ zoom: READABLE_ZOOM, x: 32 - 40 * READABLE_ZOOM });
  expect(fitView(many, board).zoom).toBe(MIN_ZOOM);
});

test("the notes cannot be dragged out of sight", () => {
  const notes = { left: 0, top: 0, right: 400, bottom: 200 };
  expect(keepInSight({ x: 5000, y: -5000, zoom: 1 }, notes, board)).toEqual({ x: 904, y: -104, zoom: 1 });
  expect(keepInSight({ x: 10, y: 10, zoom: 1 }, notes, board)).toEqual({ x: 10, y: 10, zoom: 1 });
});

test("a notch of any mouse zooms the same; a trackpad pinch goes finely", () => {
  expect(wheelFactor(100, 0)).toBeCloseTo(wheelFactor(3, 1));
  expect(wheelFactor(-120, 0)).toBeGreaterThan(1);
  expect(wheelFactor(2, 0)).toBeCloseTo(0.98, 2);
});
