import { useEffect, useRef } from "react";

function walk(pet: HTMLButtonElement, start: HTMLElement) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const [left, right, body] = Array.from(pet.querySelectorAll("span"));
  // Reserve the bottom lane for links and controls whenever they enter it.
  function clearLane() {
    const top = innerHeight - pet.offsetHeight - 14;
    const controls = document.querySelectorAll<HTMLElement>(".landing a, .landing button, .landing input, .landing summary");
    const occupied = Array.from(controls).some(el => {
      if (el === pet) return false;
      const rect = el.getBoundingClientRect();
      return rect.bottom > top && rect.top < innerHeight && rect.width > 0;
    });
    pet.style.visibility = occupied ? "hidden" : "visible";
  }
  let x = 0, direction = 1, phase = 0, rest = 0, previous = 0, frame = 0;
  let paused = false, visible = false;
  function tick(now: number) {
    const dt = Math.min((now - previous) / 1000, .05);
    previous = now;
    const size = pet.offsetWidth;
    const edge = Math.max(0, document.documentElement.clientWidth - size - 24);
    x = Math.min(x, edge);
    if (rest > 0) {
      rest -= dt;
    } else {
      phase += dt * Math.PI * 3;
      x += direction * dt * size * .85;
      if (x >= edge || x <= 0) {
        x = Math.max(0, Math.min(edge, x));
        direction *= -1;
        rest = 2.4;
      }
    }
    const step = rest > 0 ? 0 : Math.sin(phase);
    pet.style.transform = "translateX(" + x + "px)";
    left.style.transform = "rotate(" + step * 17 + "deg) translateY(" + Math.min(0, step * 4) + "%)";
    right.style.transform = "rotate(" + -step * 17 + "deg) translateY(" + Math.min(0, -step * 4) + "%)";
    body.style.transform = "translateY(" + -Math.abs(step) * 1.4 + "%)";
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    pet.hidden = !visible || reduced.matches;
    if (!pet.hidden) clearLane();
    if (!pet.hidden && !paused && !document.hidden && pet.offsetWidth) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function toggle() {
    paused = !paused;
    pet.setAttribute("aria-label", paused ? "Resume Cadence walk" : "Pause Cadence walk");
    sync();
  }
  function check() {
    const next = start.getBoundingClientRect().top < innerHeight * .8;
    if (next !== visible) { visible = next; sync(); }
    else if (!pet.hidden) clearLane();
  }
  const observer = new ResizeObserver(check);
  observer.observe(document.body);
  check();
  pet.addEventListener("click", toggle);
  addEventListener("scroll", check, { passive: true });
  addEventListener("resize", sync);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    pet.removeEventListener("click", toggle);
    removeEventListener("scroll", check);
    removeEventListener("resize", sync);
    document.removeEventListener("visibilitychange", sync);
    reduced.removeEventListener("change", sync);
  };
}

export function CompanionWalk() {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const start = document.getElementById("how");
    if (ref.current && start) return walk(ref.current, start);
    return undefined;
  }, []);
  return <button type="button" ref={ref} className="cadence-walker" aria-label="Pause Cadence walk" hidden><span></span><span></span><span></span></button>;
}
