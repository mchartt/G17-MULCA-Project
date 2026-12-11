// The book arrives closed, turns to face the reader and opens its cover.
// The cover is drawn over the exact place of the first page, so when it
// swings open the real first page is already there underneath.
type Layout = { landscape: boolean; w: number; h: number; pad: number };

export function playIntro(intro: HTMLElement, host: HTMLElement, layout: Layout, ready: () => Promise<void>): Promise<void> {
  const book = intro.querySelector<HTMLElement>("#book3d")!;
  const cover = intro.querySelector<HTMLElement>("#b-cover")!;
  const skip = intro.querySelector<HTMLButtonElement>("#intro-skip")!;
  const r = host.getBoundingClientRect();
  const { w, h, pad, landscape } = layout;
  // The closed book covers the first page and the board around it.
  const left = landscape ? r.left + w : r.left - pad;
  const width = landscape ? w + pad : w + 2 * pad;
  const T = Math.max(14, Math.round(width * 0.052));
  Object.assign(book.style, {
    left: `${left}px`,
    top: `${r.top - pad}px`,
    width: `${width}px`,
    height: `${h + 2 * pad}px`,
  });
  book.style.setProperty("--W", `${width}px`);
  book.style.setProperty("--T", `${T}px`);
  const toCenter = window.innerWidth / 2 - (left + width / 2);

  const animations: Animation[] = [];
  let finished = false;

  return new Promise<void>((resolve) => {
    const end = () => {
      if (finished) return;
      finished = true;
      for (const a of animations) a.cancel();
      intro.classList.add("see-through", "gone");
      window.setTimeout(() => {
        intro.remove();
        resolve();
      }, 280);
    };
    skip.addEventListener("click", end);
    window.addEventListener("keydown", end, { once: true });
    intro.addEventListener("pointerdown", end, { once: true });

    const arrive = book.animate(
      [
        { transform: `translate3d(${toCenter}px, 70px, -420px) rotateX(18deg) rotateY(34deg) rotateZ(-3deg)`, opacity: 0 },
        { transform: `translate3d(${toCenter}px, 0px, -180px) rotateX(9deg) rotateY(26deg) rotateZ(-1deg)`, opacity: 1, offset: 0.42 },
        { transform: `translate3d(${toCenter * 0.92}px, -4px, -160px) rotateX(8deg) rotateY(22deg) rotateZ(-0.6deg)`, opacity: 1, offset: 0.62 },
        { transform: "translate3d(0, 0, 0) rotateX(0deg) rotateY(0deg) rotateZ(0deg)", opacity: 1 },
      ],
      { duration: 2300, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
    );
    animations.push(arrive);
    window.setTimeout(() => book.classList.add("shine"), 650);

    arrive.finished
      .then(() => ready())
      .then(() => {
        if (finished) return;
        intro.classList.add("see-through");
        // Only the cover stays: the real first page is under it.
        for (const sel of [".b-back", ".b-block", ".b-spine"]) {
          intro.querySelector<HTMLElement>(sel)!.style.opacity = "0";
        }
        const open = cover.animate(
          [
            { transform: `translateZ(${T / 2}px) rotateY(0deg)` },
            { transform: `translateZ(${T / 2}px) rotateY(-180deg)` },
          ],
          { duration: 1500, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" },
        );
        animations.push(open);
        return open.finished;
      })
      .then(() => window.setTimeout(end, 120))
      .catch(() => undefined);
  });
}
