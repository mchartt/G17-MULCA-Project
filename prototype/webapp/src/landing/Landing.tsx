import { CompanionWalk } from "./CompanionWalk";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Logo, LogoMark } from "../brand/Logo";
import { saveDraftBrief } from "../lib/brief";
import { faArrowUp, faCheck, faDiscord, faSlack } from "../lib/icons";
import { LiveDemo } from "./LiveDemo";
import { ScoreHero } from "./score/ScoreHero";
import { Nav } from "./Nav";

// The little chat of "How it works": two messages, then the card Cadence posts (CS5).
const CHAT = [
  { who: "Marco", color: "var(--m1)", text: "Who can finish the conclusion slides by Friday?" },
  { who: "Sara", color: "var(--m2)", text: "I have the notes from our last meeting. I can share them." },
];

// How it works, as input → what Cadence notices → result. Each step drives the app window beside it.
const STORY = [
  {
    kicker: "What you give",
    title: "You talk. Cadence listens.",
    text: "Cadence is an AI coordinator for student teams. Share your brief, then talk in Slack, Discord or the web app.",
    points: ["Your messages, as you write them", "The assignment and your notes", "Who knows what: name, background, skills"],
  },
  {
    kicker: "What Cadence notices",
    title: "It notices what slips.",
    text: "Cadence steps in only when there is a coordination gap. Otherwise it stays quiet.",
    points: ["A task nobody took", "Work waiting on other work", "A decision going in circles, or reopened"],
  },
  {
    kicker: "What you get",
    title: "You decide. Cadence remembers.",
    text: "One short card with the reason and the messages behind it. One click from any member, and the plan is updated.",
    points: ["Confirm, change, or “not now”", "Tasks, dates and dependencies in one place", "Every decision kept with its why"],
  },
];

// The three needs the tutor named on 18/11, as the hero's three cards.
const NEEDS = [
  {
    label: "What waits on what",
    need: "Dependency",
    title: "The charts wait on the survey",
    line: "Stuck until the survey closes. Cadence flags it before the deadline.",
    img: { src: "/brand/need-waiting.webp", width: 1200, height: 675, position: "30% 50%" },
  },
  {
    label: "Who does what",
    need: "Ownership",
    title: "Write the conclusion slides",
    line: "It sits in To Do with no name on it. Sara could own it, by 27 Nov.",
    img: { src: "/brand/need-owner.webp", width: 1200, height: 675, position: "58% 50%" },
  },
  {
    label: "What was decided",
    need: "Decision",
    title: "Interviews or a survey?",
    line: "The same two options, argued again. Close it with one click and keep the reasons.",
    img: { src: "/brand/need-decision.webp", width: 1200, height: 675, position: "35% 55%" },
  },
];

// The user guide, in the order the app walks you through it.
const GUIDE = [
  { title: "Create your account", text: "A name, an email, a password." },
  { title: "Tell Cadence who you are", text: "Your background and skills, so it can suggest who could take a task." },
  { title: "Describe the project", text: "Its name, what it is about, and the brief. Drop the documents in." },
  { title: "Invite your team and talk", text: "Share the room code. A short tour shows you the rest." },
];

const RULES = ["Nothing changes until a member confirms.", "It never scores or ranks people.", "It stays quiet when the group is doing fine."];

/** Reduced motion: no scroll effects, everything shown at once. */
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scroll progress as CSS variables, one rAF per frame:
 *   on the page                --progress (0..1 of the whole page);
 *   on every [data-scroll]     --p   (0 when its top reaches the bottom of the screen, 1 when its bottom leaves the top);
 *   on every [data-pin]        --pin (0 when it reaches the top of the screen, 1 when its sticky part is released).
 * CSS does the rest (the hero's photo, the cadence line, the stage).
 */
function useScrollVars(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const page = root.current;
    if (!page) return;
    if (calm()) {
      page.querySelectorAll<HTMLElement>("[data-scroll]").forEach((el) => el.style.setProperty("--p", "1"));
      return;
    }
    const clamp01 = (n: number) => String(Math.max(0, Math.min(1, n)));
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      page.style.setProperty("--progress", clamp01(max > 0 ? scrollY / max : 0));
      page.querySelectorAll<HTMLElement>("[data-scroll]").forEach((el) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--p", clamp01((innerHeight - r.top) / (innerHeight + r.height)));
      });
      page.querySelectorAll<HTMLElement>("[data-pin]").forEach((el) => {
        const r = el.getBoundingClientRect();
        const run = r.height - innerHeight;
        el.style.setProperty("--pin", clamp01(run > 0 ? -r.top / run : 0));
      });
    };
    const onScroll = () => (frame ||= requestAnimationFrame(update));
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [root]);
}

/** The step of the story in the middle of the screen. */
function useActiveStep(count: number) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    if (typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.step))),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.slice(0, count).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [count]);
  return { active, refs };
}

/** The picture beside the story: the same little chat, at the step being read. */
function Stage({ step }: { step: number }) {
  return (
    <div className="stage" data-step={step} aria-hidden="true">
      <div className="stage__window">
        <div className="stage__bar"><i /><i /><i /><span>AUI group 17 · Group chat</span></div>
        <div className="stage__body">
          {CHAT.map((m, i) => (
            <div key={m.who} className="stage__msg" style={{ ["--d" as string]: `${i * 120}ms` }}>
              <span className="avatar avatar--small" style={{ background: m.color }}>{m.who[0]}</span>
              <span><strong>{m.who}</strong> {m.text}</span>
            </div>
          ))}
          <div className="stage__card">
            <p className="stage__from"><LogoMark size={16} /> Cadence <em>Ownership</em></p>
            <p className="stage__title">Write the conclusion slides</p>
            <p className="stage__why">Sara has the notes. Could she finish the slides by Fri 27 Nov?</p>
            <div className="stage__buttons"><b>Confirm</b><span>Change</span><span>Not now</span></div>
          </div>
          <div className="stage__done">
            <FontAwesomeIcon icon={faCheck} /> <span>Sara confirmed. Added to Tasks: <strong>Write the conclusion slides</strong>, Sara, 27 Nov</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The hero's prompt bar: what the group is working on goes with the member to the sign-up and pre-fills the project. */
function PromptBar() {
  const [text, setText] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    saveDraftBrief(text);
    location.assign("/login");
  };
  return (
    <form className="prompt" onSubmit={submit}>
      <label htmlFor="hero-prompt" className="sr-only">Describe your group project</label>
      <input
        id="hero-prompt"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={400}
        placeholder="Describe your group project…"
        autoComplete="off"
      />
      <button type="submit" className="prompt__send" aria-label="Start with this description">
        <FontAwesomeIcon icon={faArrowUp} />
      </button>
    </form>
  );
}

/** Where Cadence works: the group's own chat, or the browser. */
function Where({ long = false }: { long?: boolean }) {
  return (
    <p className={`where${long ? " where--long" : ""}`}>
      <span className="where__label">{long ? "Add Cadence to the chat your group already uses:" : "Works in"}</span>
      <span className="where__app"><FontAwesomeIcon icon={faDiscord} aria-hidden="true" /> Discord</span>
      <span className="where__app"><FontAwesomeIcon icon={faSlack} aria-hidden="true" /> Slack</span>
      <span className="where__app"><LogoMark size={16} /> {long ? "or the web app" : "Web app"}</span>
    </p>
  );
}

/** The opening: the headline, then the three needs as cards (pinned on wide screens). */
function Reel() {
  return (
    <section className="reel" data-pin aria-labelledby="hero-title">
      <div className="reel__pin">
        <div className="reel__photo" aria-hidden="true">
          <img src="/brand/team-planning.webp" width={1920} height={1080} alt="" decoding="async" fetchPriority="high" />
        </div>
        <div className="reel__intro">
          <div className="reel__copy">
            <h1 id="hero-title">Your group talks. Cadence keeps it moving.</h1>
            <p className="reel__lead">
              Cadence is a bot for student project groups. It reads your chat, spots tasks nobody took, work that is blocked and decisions left open, and posts a suggestion. Nothing changes until someone in the group confirms.
            </p>
            <PromptBar />
            <div className="reel__actions">
              <a className="btn btn--soft btn--large" href="#demo">Try the demo</a>
              <Where />
            </div>
          </div>
        </div>
        <header className="reel__after">
          <h2 id="needs-title">Three things that slow every group down.</h2>
          <p>Cadence spots them in the chat and suggests the next step, with the reason.</p>
        </header>
        <ul className="reel__row" aria-labelledby="needs-title" tabIndex={0}>
          {NEEDS.map((n, i) => (
            <li key={n.need} className={`reel__card${i === 1 ? " reel__card--main" : ""}`} style={{ ["--k" as string]: i - 1 } as CSSProperties}>
              <div className="reel__media">
                <img className="reel__img" src={n.img.src} style={{ objectPosition: n.img.position }} width={n.img.width} height={n.img.height} alt="" loading={i === 1 ? "eager" : "lazy"} decoding="async" />
                <h3 className="reel__label">{n.label}</h3>
              </div>
              <div className="reel__chip">
                <p className="reel__from"><LogoMark size={16} /> Cadence <em>{n.need}</em></p>
                <p className="reel__title">{n.title}</p>
                <p className="reel__line">{n.line}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The public page: what Cadence does, a demo to try, how it works, how to start. Every way in leads to /login. */
export function Landing() {
  const page = useRef<HTMLDivElement>(null);
  useScrollVars(page);
  const { active, refs } = useActiveStep(STORY.length);

  return (
    <div className="landing" id="top" ref={page}>
      <Nav />

      <Reel />

      <ScoreHero titleId="plan-title">
        <h2 id="plan-title">Your chat becomes a plan.</h2>
        <p className="score__lead">When someone takes on a task in the chat, Cadence puts it on the group's board as a suggestion. It becomes part of the plan only when someone in the group confirms it.</p>
      </ScoreHero>

      <section id="how" className="flow" data-scroll aria-labelledby="how-title">
        <header className="flow__head">
          <h2 id="how-title">From a message to a decision, in three steps.</h2>
        </header>
        <div className="flow__grid">
          <div className="flow__track">
            {/* The cadence line: drawn as the page scrolls, one checkpoint per step. */}
            <svg className="flow__line" viewBox="0 0 4 100" preserveAspectRatio="none" aria-hidden="true">
              <line x1="2" y1="0" x2="2" y2="100" className="flow__line-base" />
              <line x1="2" y1="0" x2="2" y2="100" className="flow__line-fill" pathLength={1} />
            </svg>
            <ol className="flow__steps">
              {STORY.map((s, i) => (
                <li key={s.title} ref={(el) => { refs.current[i] = el; }} data-step={i} className={`flow__step${active === i ? " is-active" : ""}${active > i ? " is-done" : ""}`}>
                  <span className="flow__dot" aria-hidden="true">{active > i ? <FontAwesomeIcon icon={faCheck} /> : i + 1}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                  <ul className="bullets">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
                </li>
              ))}
            </ol>
          </div>
          <div className="flow__stage"><Stage step={active} /></div>
        </div>
      </section>

      <section id="demo" className="band doodles" aria-labelledby="demo-title">
        <div className="tryit">
          <div className="tryit__text">
            <img className="companion" src="/brand/cadence-present.webp" width={752} height={896} alt="" loading="lazy" decoding="async" />
            <h2 id="demo-title">What would your team do?</h2>
            <p>Pick a sample chat. See what Cadence spots, then answer its suggestion to see how the plan changes.</p>
          </div>
          <LiveDemo />
        </div>
      </section>

      <section className="band band--plain" aria-labelledby="guide-title">
        <div className="guide">
          <h2 id="guide-title">Set up in two minutes. Then just talk.</h2>
          <ol>
            {GUIDE.map((g, i) => (
              <li key={g.title}>
                <span className="guide__n" aria-hidden="true">{i + 1}</span>
                <h3>{g.title}</h3>
                <p>{g.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="rule" aria-labelledby="rule-title">
        <div className="rule__inner">
          <div className="companion-seal">
            <img className="companion" src="/brand/cadence-wave.webp" width={752} height={896} alt="" loading="lazy" decoding="async" />
          </div>
          <h2 id="rule-title">Cadence suggests.<br /><em>Your group decides.</em></h2>
          <ul className="rule__list">{RULES.map((r) => <li key={r}><FontAwesomeIcon icon={faCheck} /> {r}</li>)}</ul>
          <Where long />
          <div className="rule__actions">
            <a className="btn btn--primary btn--large" href="/login">Get started</a>
            <a className="btn btn--outline btn--large" href="/login">Log in or create an account</a>
          </div>
        </div>
      </section>

      <CompanionWalk />
      <footer className="foot">
        <Logo size={20} />
        <p>Cadence is the Group Coordinator prototype of group 17, Advanced User Interfaces 2026–27, Politecnico di Milano.</p>
        <p><a href="/preview/connections">Previews of what comes next</a>, with sample data. Icons by Font Awesome Free (CC BY 4.0). Type: Schibsted Grotesk, Newsreader, JetBrains Mono (SIL OFL).</p>
      </footer>
    </div>
  );
}
