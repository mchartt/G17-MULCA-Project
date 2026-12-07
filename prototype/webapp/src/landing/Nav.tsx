import { Logo } from "../brand/Logo";

/**
 * Slim floating bar on the landing and on /login. Signed in, it stops
 * selling: no "Open your space" (you are in), only the way back to your
 * projects; the account actions live in the home's own header.
 */
export function Nav({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <header className={`nav nav--light${signedIn ? " nav--in" : ""}`}>
      <a className="nav__brand" href={signedIn ? "/login" : "/#top"} aria-label={signedIn ? "Cadence, your projects" : "Cadence, home"}><Logo size={26} /></a>
      <nav aria-label="Page">
        {signedIn ? (
          <>
            <a className="nav__opt" href="/">About Cadence</a>
            <a className="nav__opt" href="/login">Your projects</a>
          </>
        ) : (
          <>
            <a className="nav__opt" href="/#how">How it works</a>
            <a className="nav__opt" href="/#demo">Try it</a>
            <a className="nav__opt" href="/login#privacy">Privacy</a>
            <a className="nav__cta" href="/login">Open your space</a>
          </>
        )}
      </nav>
    </header>
  );
}
