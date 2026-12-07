// Run after `npm run build`. Reports where each marker string ended up.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function filesUnder(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...filesUnder(path));
    else out.push(path);
  }
  return out;
}

function contains(dir, text) {
  return filesUnder(dir).some((file) => readFileSync(file, "utf8").includes(text));
}

const browser = ".next/static";
const markers = [
  ["server-only (lib/books.ts)", "SERVER_ONLY_MARKER_41c7"],
  ["client (LikeButton.tsx)", "CLIENT_BUNDLE_MARKER_9b2e"],
  ["plain helper (lib/format.ts)", "PLAIN_HELPER_MARKER_5d10"],
];
for (const [label, text] of markers) {
  console.log(`in browser files: ${label.padEnd(30)} ${contains(browser, text)}`);
}

const html = readFileSync(".next/server/app/index.html", "utf8").replace(/<!-- -->/g, "");
console.log(`in prerendered HTML: book list ${html.includes("Moon Atlas") && html.includes("River Maps")}`);
console.log(`in prerendered HTML: "Likes: 3" ${html.includes("Likes: 3")}`);
console.log(`in prerendered HTML: notes text ${html.includes("Notes are rendered on the server")}`);
