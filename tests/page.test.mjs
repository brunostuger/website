// Tests for the pages themselves (index.html and 404.html): every picture, font and file
// they point to is really on the live site, every in-page link and every heading a card
// or section is named after can be found, and every picture has alt text.
// They read the site folder, so they run on any computer:
//   node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const site = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, site), "utf8");

// Every file the live site serves, with its exact letter case. A Mac finds "Logo.png"
// when asked for "logo.png", but the live site doesn't, so names are compared exactly.
// Names listed in .assetsignore stay off the live site, so they're left out here too.
const rules = read(".assetsignore").split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
const ignored = (name) => rules.some((rule) => (rule.endsWith("*") ? name.startsWith(rule.slice(0, -1)) : name === rule));
function servedFiles(folder = "") {
  return readdirSync(new URL(folder || "./", site), { withFileTypes: true })
    .filter((entry) => !ignored(entry.name))
    .flatMap((entry) => (entry.isDirectory() ? servedFiles(`${folder}${entry.name}/`) : [`${folder}${entry.name}`]));
}
const served = new Set(servedFiles());

// The site files a page points to: src and href values, url(...) in CSS, and full
// addresses on this site (like the share picture). Links to other sites, email and phone
// links, data: pictures and in-page anchors (#...) are skipped. The site's own address
// with no file after it is the home page.
function localFiles(text) {
  const found = [
    ...[...text.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]),
    ...[...text.matchAll(/\scontent="(https:\/\/brunostuger\.com\/[^"]*)"/g)].map((m) => m[1]),
    ...[...text.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]),
  ];
  return found
    .map((path) => path.replace(/^https:\/\/brunostuger\.com\//, "/"))
    .filter((path) => !/^(https?|mailto|tel|data):/.test(path) && !path.startsWith("#"))
    .filter((path) => path !== "/voice") // the voice agent demo: another project serves that address
    .map((path) => decodeURIComponent(path.split(/[?#]/)[0]).replace(/^\//, "") || "index.html");
}
const ids = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);

for (const page of ["index.html", "404.html", "style.css"]) {
  test(`every site file ${page} points to is on the live site`, () => {
    const files = localFiles(read(page));
    assert.ok(files.length > 0);
    assert.deepEqual(files.filter((path) => !served.has(path)), []);
  });
}

for (const page of ["index.html", "404.html"]) {
  test(`every in-page link on ${page} goes to an id that exists`, () => {
    const html = read(page);
    const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(anchors.filter((id) => !ids(html).includes(id)), []);
  });
}

test("every id on the home page is used only once", () => {
  const all = ids(read("index.html"));
  assert.deepEqual(all.filter((id, i) => all.indexOf(id) !== i), []);
});

test("every aria-labelledby and aria-controls on the home page names an id that exists", () => {
  const html = read("index.html");
  const names = [...html.matchAll(/aria-(?:labelledby|controls)="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/));
  assert.ok(names.length > 0);
  assert.deepEqual(names.filter((id) => !ids(html).includes(id)), []);
});

test("every picture on the home page has alt text, even if it's empty", () => {
  const imgs = [...read("index.html").matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  assert.ok(imgs.length > 0);
  assert.deepEqual(imgs.filter((tag) => !/\salt="/.test(tag)), []);
});

test("the dispatcher card links to the live demo, in a new tab", () => {
  const card = read("index.html").match(/<article[^>]*aria-labelledby="work-1"[\s\S]*?<\/article>/)[0];
  const link = card.match(/<a\b[^>]*href="https:\/\/brunostuger\.com\/voice"[^>]*>/);
  assert.ok(link, "no link to the demo on the dispatcher card");
  assert.match(link[0], /\starget="_blank"/);
  assert.match(link[0], /\srel="noopener"/);
});
