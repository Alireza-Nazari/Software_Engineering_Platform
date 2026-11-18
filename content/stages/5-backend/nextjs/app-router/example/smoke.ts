import assert from "node:assert/strict";

const baseUrl = process.env.APP_ROUTER_URL ?? "http://127.0.0.1:3100";

const cases: [string, string, boolean][] = [
  ["/", "Choose a book", false],
  ["/books", "Books", true],
  ["/books/moon", "Moon Atlas", true],
  ["/books/rivers", "River Maps", true],
  ["/books/moon?view=compact", "Moon Atlas", true],
  ["/help", "Help home", false],
  ["/help/account", "account", false],
  ["/help/account/password", "account / password", false],
];

for (const [path, heading, hasCatalog] of cases) {
  const response = await fetch(new URL(path, baseUrl));
  const html = await response.text();
  assert.equal(response.status, 200, path);
  assert.ok(html.includes(`<h1>${heading}</h1>`), path);
  assert.equal(html.includes("Catalog shelf"), hasCatalog, path);
  console.log(`${path} -> ${heading}; catalog=${hasCatalog}`);
}

for (const path of ["/missing", "/books/unknown", "/books/_data/books", "/books/moon/maps", "/(catalog)/books"]) {
  const response = await fetch(new URL(path, baseUrl));
  assert.equal(response.status, 404, path);
  await response.text();
  console.log(`${path} -> HTTP 404`);
}
