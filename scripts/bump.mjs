/* CACHE-BUSTING (Hugo #72): Safari cached ES-Module zu aggressiv — nach einem
   Update lud der normale Tab die NEUE index.html mit ALTEM js (Cache-Mix) ->
   das Spiel bootete nicht und keine Bosse waren waehlbar. Fix: alle relativen
   Imports + script/stylesheet-Tags tragen ?v=<VERSION>. Neues Release:
     node scripts/bump.mjs 73
   hebt die Version UEBERALL an (Marker in index.html manuell anpassen oder
   gleich hier mit reinziehen). Kein Build noetig — Datei wird direkt umgeschrieben. */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const version = process.argv[2];
if (!version || !/^[A-Za-z0-9.\-]+$/.test(version)) {
  console.error("Aufruf: node scripts/bump.mjs <version>  (z.B. 73)");
  process.exit(1);
}

function walkJs(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkJs(p, out);
    else if (name.endsWith(".js")) out.push(p);
  }
  return out;
}

/* relative Importe: from "./x.js" | from '../bosses/x.js' | import("./x.js") */
const importRe = /(from\s*|import\()\s*(["'])(\.\.?\/[^"']+\.js)(\?v=[A-Za-z0-9.\-]+)?\2/g;
let files = 0, hits = 0;
for (const file of walkJs(join(root, "js"))) {
  const src = readFileSync(file, "utf8");
  const next = src.replace(importRe, (m, pre, q, path, query) => {
    hits++;
    return `${pre}${q}${path}?v=${version}${q}`;
  });
  if (next !== src) { writeFileSync(file, next); files++; }
}

/* index.html: script src + stylesheet href */
const htmlPath = join(root, "index.html");
let html = readFileSync(htmlPath, "utf8");
const tagRe = /((?:<script[^>]*\bsrc=|<link[^>]*\bhref=))(["'])([^"']+\.js|[^"']+\.css)(\?v=[A-Za-z0-9.\-]+)?\2/g;
let tagHits = 0;
html = html.replace(tagRe, (m, pre, q, path, query) => {
  tagHits++;
  return `${pre}${q}${path}?v=${version}${q}`;
});
writeFileSync(htmlPath, html);
console.log(`bump v=${version}: ${files} js-Dateien (${hits} Imports), index.html (${tagHits} Tags)`);
