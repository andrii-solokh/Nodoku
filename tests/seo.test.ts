import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readRootFile = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("homepage metadata describes Nodoku as a 3D spatial reasoning puzzle", async () => {
  const html = await readRootFile("index.html");

  for (const value of [
    '<title>Nodoku — 3D Spatial Reasoning Puzzle</title>',
    '<meta name="robots" content="index,follow" />',
    '<link rel="canonical" href="https://nodoku.solokh.com/" />',
    '<meta property="og:title" content="Nodoku — 3D Spatial Reasoning Puzzle" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    '"@type": "VideoGame"',
    '<h1>3D Spatial Reasoning Puzzle</h1>',
  ]) assert.ok(html.includes(value), `missing ${value}`);
});

test("all editions keep one H1 and render the guide after the game, not the old article", async () => {
  const [pages, app, statistics] = await Promise.all([
    Promise.all(["index.html", "dots/index.html", "groks/index.html"].map(readRootFile)),
    readRootFile("src/main.ts"),
    readRootFile("src/statistics.ts"),
  ]);

  for (const html of pages) {
    assert.doesNotMatch(html, /class="seo-content"|"@type": "FAQPage"|Frequently Asked Questions/);
    assert.match(html, /<div id="app">\s*<main class="prerender-home">/);
    assert.match(html, /<!-- edition-guide -->/);
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
  }
  assert.equal((app.match(/<h1\b/g) || []).length, 1);
  assert.match(app, /<h1 id="home-title">3D Spatial Reasoning Puzzle<\/h1>/);
  assert.equal((statistics.match(/<h1\b/g) || []).length, 0);
});

test("robots and sitemap permit discovery of the canonical homepage", async () => {
  const [robots, sitemap] = await Promise.all([
    readRootFile("static/robots.txt"),
    readRootFile("static/sitemap.xml"),
  ]);

  assert.match(robots, /^User-agent: \*\nAllow: \/\n/m);
  assert.match(robots, /Sitemap: https:\/\/nodoku\.solokh\.com\/sitemap\.xml/);
  assert.match(sitemap, /<loc>https:\/\/nodoku\.solokh\.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/nodoku\.solokh\.com\/dots\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/nodoku\.solokh\.com\/groks\/<\/loc>/);
});

test("the geometric bot edition has its own canonical page and route", async () => {
  const [groks, redirects, vite] = await Promise.all([
    readRootFile("groks/index.html"), readRootFile("static/_redirects"),
    readRootFile("vite.config.mts"),
  ]);
  assert.match(groks, /name="theme-color" content="#0e0f10"/);
  assert.match(groks, /rel="canonical" href="https:\/\/nodoku\.solokh\.com\/groks\/"/);
  assert.match(groks, /src\/groks-favicon\.svg/);
  assert.match(redirects, /^\/groks \/groks\/ 308/m);
  assert.match(vite, /groks: new URL\("\.\/groks\/index\.html"/);
});

test("the character edition has its own canonical page and the root keeps classic branding", async () => {
  const [home, dots, app, redirects] = await Promise.all([
    readRootFile("index.html"), readRootFile("dots/index.html"),
    readRootFile("src/main.ts"), readRootFile("static/_redirects"),
  ]);
  assert.match(home, /name="theme-color" content="#eeedf6"/);
  assert.match(dots, /name="theme-color" content="#07070b"/);
  assert.match(dots, /rel="canonical" href="https:\/\/nodoku\.solokh\.com\/dots\/"/);
  assert.match(dots, /src\/dots-favicon\.svg/);
  assert.match(app, /g fill="#a9cbbd"/);
  assert.match(redirects, /^\/dots \/dots\/ 308/m);
});


test("homepage ships a motion-safe branded loading screen", async () => {
  const [html, app] = await Promise.all([readRootFile("index.html"), readRootFile("src/main.ts")]);
  assert.match(html, /id="app-loader"/);
  assert.match(html, /Preparing your puzzle/);
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.match(html, /loader-progress/);
  assert.match(html, /startup-error-details/);
  assert.match(app, /function finishLoading\(\)/);
  assert.match(app, /fill="#68b9ff"/);
  assert.match(app, /fill="#f78cda"/);
  assert.match(app, /g fill="#a9cbbd"/);
  assert.match(app, /loadingScreen\.classList\.add\("is-ready"\)/);
});

test("unknown paths get a real noindex 404 page instead of the homepage", async () => {
  // Cloudflare Pages serves index.html with 200 for unmatched paths unless a top-level 404.html exists.
  const notFound = await readRootFile("static/404.html");
  assert.match(notFound, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(notFound, /rel="canonical"/);
  assert.match(notFound, /href="\/"/);
});

test("the melody credit links to the extensionless music page that declares its canonical", async () => {
  const [app, credits] = await Promise.all([readRootFile("src/main.ts"), readRootFile("static/music-credits.html")]);
  // Pages answers /music-credits.html with a 308, which Search Console reports as "Page with redirect".
  assert.doesNotMatch(app, /music-credits\.html/);
  assert.match(app, /href="\/music-credits"/);
  assert.match(credits, /<link rel="canonical" href="https:\/\/nodoku\.solokh\.com\/music-credits">/);
});

test("the sign-in popup stays out of the index at the URL Pages actually serves", async () => {
  const headers = await readRootFile("static/_headers");
  // Pages serves signin.html at /signin, so the header must match that path too.
  assert.match(headers, /^\/signin\n(?: {2}.+\n)*? {2}X-Robots-Tag: noindex/m);
});
