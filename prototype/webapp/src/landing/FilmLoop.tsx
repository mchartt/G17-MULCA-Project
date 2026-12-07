import { useEffect, useRef, useState } from "react";

/**
 * The closing section's film: a violet pencil line on a staff being inked by a
 * fountain pen (ElevenLabs, Seedance 2.5 at 1080p from a Seedream still,
 * docs/redesign/assets.md). Decorative. It loads only when the section comes
 * near, plays only while it is on screen, and stays on its still frame for
 * reduced motion or Save-Data.
 */
export function FilmLoop() {
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const v = video.current;
    if (!v || still || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setNear(true);
        v.play().catch(() => undefined);
      } else v.pause();
    }, { rootMargin: "200px 0px" });
    io.observe(v);
    return () => io.disconnect();
  }, [still]);

  return (
    <div className="film-loop" aria-hidden="true">
      <picture>
        <source type="image/avif" srcSet="/brand/ink-still-960.avif 960w, /brand/ink-still-1920.avif 1920w" sizes="100vw" />
        <img className="film-loop__still" src="/brand/ink-still-1920.webp" srcSet="/brand/ink-still-960.webp 960w, /brand/ink-still-1920.webp 1920w" sizes="100vw" width={1920} height={1080} alt="" loading="lazy" decoding="async" />
      </picture>
      {!still && (
        <video ref={video} className="film-loop__video" muted loop playsInline preload="none" poster="/brand/ink-still-1920.webp" width={1920} height={1080}>
          {near && <source src="/brand/ink-loop-1080.webm" type="video/webm" />}
          {near && <source src="/brand/ink-loop-1080.mp4" type="video/mp4" />}
        </video>
      )}
    </div>
  );
}
