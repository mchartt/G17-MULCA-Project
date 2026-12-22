import { useEffect, useState, type ReactNode } from "react";
import type { Inline } from "../lib/agentText";

type Render = (latex: string, display: boolean) => string;
let loading: Promise<Render> | null = null;

/** KaTeX and its fonts, fetched the first time an answer holds a formula. */
function loadKatex(): Promise<Render> {
  loading ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(
    ([{ default: katex }]) =>
      (latex, display) =>
        // trust off: no links, images or HTML from a formula; an error is shown as the source text.
        katex.renderToString(latex, { displayMode: display, throwOnError: true, trust: false, maxSize: 20, maxExpand: 200, output: "htmlAndMathml" }),
  );
  loading.catch(() => { loading = null; });
  return loading;
}

/** A LaTeX formula; its source stays readable while the library loads and when it cannot be drawn. */
export function Formula({ latex, display = false }: { latex: string; display?: boolean }) {
  const [html, setHtml] = useState("");
  useEffect(() => {
    let gone = false;
    loadKatex()
      .then((render) => { if (!gone) setHtml(render(latex, display)); })
      .catch(() => { if (!gone) setHtml(""); });
    return () => { gone = true; };
  }, [latex, display]);
  const look = display ? "formula formula--display" : "formula";
  // KaTeX escapes the text it is given: this markup is its own, never the model's.
  return html ? <span className={look} dangerouslySetInnerHTML={{ __html: html }} /> : <code className={`${look} msg__code`}>{latex}</code>;
}

/** The pieces of a line Cadence wrote: bold, `code` and formulas; `words` draws the plain text (as it is by default). */
export function InlineText({ parts, words = (text) => text }: { parts: Inline[]; words?: (text: string) => ReactNode }) {
  return parts.map((p, n) => {
    const piece = p.as === "math" ? <Formula latex={p.text} /> : p.as === "code" ? <code className="msg__code">{p.text}</code> : words(p.text);
    return p.bold ? <strong key={n}>{piece}</strong> : <span key={n}>{piece}</span>;
  });
}
