import { readFileSync } from "node:fs";

// This generated format is specific to the Next.js build inspected in this lesson.
const manifest: Record<string, string> = JSON.parse(
  readFileSync(new URL("./.next/app-path-routes-manifest.json", import.meta.url), "utf8"),
);
const sourceEntries = [
  "/(catalog)/books/[slug]/page",
  "/(catalog)/books/page",
  "/help/[[...parts]]/page",
  "/page",
];
for (const entry of sourceEntries) {
  if (!(entry in manifest)) throw new Error(`Missing compiled entry: ${entry}`);
  console.log(`${entry} -> ${manifest[entry]}`);
}
