/**
 * Cadence's mark: the violet "C" of the brand board (new logo, 11/12).
 * The picture is public/brand/cadence-mark.svg (vector), sharp at any size.
 * Decorative next to the word "Cadence" (alt="" and aria-hidden), so screen
 * readers read the name once.
 */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <img
      className={className}
      src="/brand/cadence-mark.svg"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      decoding="async"
      draggable={false}
    />
  );
}

/** The mark and the word, as on the brand board. */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={`logo${className ? ` ${className}` : ""}`}>
      <LogoMark size={size} />
      <span className="logo__word">Cadence</span>
    </span>
  );
}
