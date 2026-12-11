// Just what the reader uses of StPageFlip 2.0.7 (MIT), which ships no types.
declare module "page-flip/dist/js/page-flip.module.js" {
  export type FlipEvent = { data: unknown; object: PageFlip };
  export class PageFlip {
    constructor(el: HTMLElement, settings: Record<string, unknown>);
    loadFromHTML(items: HTMLElement[]): void;
    on(event: "flip" | "changeState" | "changeOrientation" | "init" | "update", cb: (e: FlipEvent) => void): PageFlip;
    flip(page: number, corner?: "top" | "bottom"): void;
    flipNext(corner?: "top" | "bottom"): void;
    flipPrev(corner?: "top" | "bottom"): void;
    turnToPage(page: number): void;
    getCurrentPageIndex(): number;
    getUI(): { update(): void };
    update(): void;
    destroy(): void;
  }
}
