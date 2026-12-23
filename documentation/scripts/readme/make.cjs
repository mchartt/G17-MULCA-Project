// Renders the pictures of the README from screenshots of the web app:
//   cover.png        the project cover (2:1, also fits GitHub's social preview)
//   mac-<name>.png   a screen inside the MacBook of scripts/devices_v2/devices.css
//
// Usage: node make.cjs [name ...]     (all pictures without arguments)
// Needs Playwright with Chromium (CHROME points at another browser).
// The screens are 1440x900 captures at 2x, in assets/readme/screens/.
const { chromium } = require("playwright");
const { readFileSync, writeFileSync, unlinkSync, existsSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

const DOCS = resolve(__dirname, "../..");
const OUT = join(DOCS, "assets/readme");
const SCREENS = join(OUT, "screens");
const url = (...parts) => pathToFileURL(join(DOCS, ...parts)).href;

const ADDRESS = "cadence-coordinator.onrender.com";
const COVER_SCREEN = "owner-and-date";
const MOCKUPS = ["dependencies", "owner-and-date", "decision", "web-sources", "tasks", "library", "reflection"];

const font = (family, file, weight) =>
  `@font-face { font-family: "${family}"; font-weight: ${weight}; src: url("${url("assets/fonts", file)}"); }`;
const FONTS = [
  font("Newsreader", "Newsreader-VF.ttf", "200 800"),
  font("Schibsted Grotesk", "static/SchibstedGrotesk-Regular.ttf", 400),
  font("Schibsted Grotesk", "static/SchibstedGrotesk-SemiBold.ttf", 600),
  font("Schibsted Grotesk", "static/SchibstedGrotesk-Bold.ttf", 700),
  font("IBM Plex Sans", "v2/IBMPlexSans-400.ttf", 400),
  font("IBM Plex Sans", "v2/IBMPlexSans-500.ttf", 500),
  font("IBM Plex Sans", "v2/IBMPlexSans-700.ttf", 700),
].join("\n");
const DEVICES = readFileSync(join(DOCS, "scripts/devices_v2/devices.css"), "utf8");

// The laptop is 1300 px wide and 836 px tall before scaling.
const macbook = (screen) => `
  <div class="mbp">
    <div class="lid"><div class="glass"><div class="screen">
      <div class="menubar"><b>Chrome</b><span>File</span><span>Edit</span><span>View</span><span>History</span><span>Window</span><span>Help</span></div>
      <div class="browser">
        <span class="tl" style="background:#ff5f57"></span><span class="tl" style="background:#febc2e"></span><span class="tl" style="background:#28c840"></span>
        <div class="url">${ADDRESS}</div><span style="width:60px"></span>
      </div>
      <img class="app" src="${pathToFileURL(join(SCREENS, `${screen}.png`)).href}">
      <div class="notch"></div>
    </div></div></div>
    <div class="hinge"></div><div class="base"></div><div class="shadow"></div>
  </div>`;

// The rhythm of a chat: many short messages, one proposal (dashed), then the
// same proposal confirmed (solid). Widths in px.
const beat = (width, kind = "") => `<i class="${kind}" style="width:${width}px"></i>`;
const RHYTHM = [34, 58, 22, 46, 28].map((w) => beat(w)).join("") + beat(84, "proposed") + beat(26) + beat(84, "decided");

const cover = () => ({
  width: 1280,
  height: 640,
  scale: 2,
  html: `
  <style>
    .cover { position: relative; width: 1280px; height: 640px; overflow: hidden; background: #2A2066; color: #fff; }
    .brand { position: absolute; left: 72px; top: 64px; display: flex; align-items: center; gap: 13px; font: 700 27px/1 "Schibsted Grotesk"; letter-spacing: -.02em; }
    .brand img { width: 42px; height: 45px; }
    h1 { position: absolute; left: 70px; top: 172px; margin: 0; font: 500 70px/1.02 "Newsreader"; letter-spacing: -.026em; }
    p { position: absolute; left: 72px; top: 412px; width: 440px; margin: 0; font: 400 20px/1.45 "Schibsted Grotesk"; color: #D9D2FF; }
    .rhythm { position: absolute; left: 72px; bottom: 66px; display: flex; gap: 8px; }
    .rhythm i { height: 14px; border-radius: 4px; background: #5546A6; }
    .rhythm .proposed { background: none; border: 2px dashed #B9A8FF; }
    .rhythm .decided { background: #fff; }
    .laptop { position: absolute; left: 610px; top: 84px; width: 1300px; transform: scale(.76); transform-origin: 0 0; }
  </style>
  <div class="cover">
    <div class="brand"><img src="${url("assets/brand/cadence-mark.svg")}">Cadence</div>
    <h1>Your group talks.<br>Cadence keeps<br>it moving.</h1>
    <p>A coordinator for student project groups. It proposes one next step, and the group decides.</p>
    <div class="rhythm">${RHYTHM}</div>
    <div class="laptop">${macbook(COVER_SCREEN)}</div>
  </div>`,
});

const mockup = (screen) => ({
  width: 1440,
  height: 960,
  scale: 4 / 3,
  html: `
  <style>
    .panel { position: relative; width: 1440px; height: 960px; overflow: hidden; border-radius: 28px; background: #E9E5FF; }
    .laptop { position: absolute; left: 120px; top: 64px; }
  </style>
  <div class="panel"><div class="laptop">${macbook(screen)}</div></div>`,
});

async function render(browser, { width, height, scale, html }, file) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  const source = join(OUT, `_${process.pid}.html`);
  writeFileSync(source, `<!doctype html><meta charset="utf-8"><style>${FONTS}\n${DEVICES}\n.mbp .shadow { z-index: 0; } .mbp .lid, .mbp .hinge, .mbp .base { z-index: 1; } .mbp .base { margin-left: -50px; }</style>${html}`);
  try {
    await page.goto(pathToFileURL(source).href);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file, omitBackground: true });
  } finally {
    unlinkSync(source);
    await page.close();
  }
}

async function main() {
  const wanted = process.argv.slice(2);
  const pick = (name) => !wanted.length || wanted.includes(name);
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    if (pick("cover")) await render(browser, cover(), join(OUT, "cover.png"));
    for (const name of MOCKUPS.filter(pick)) {
      if (!existsSync(join(SCREENS, `${name}.png`))) throw new Error(`missing screen: ${name}.png`);
      await render(browser, mockup(name), join(OUT, `mac-${name}.png`));
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
