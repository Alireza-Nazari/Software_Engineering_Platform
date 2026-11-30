// Run against a production server: npm run build, then npm run start, then npm run smoke.
const base = process.env.LAB_URL ?? "http://127.0.0.1:3120";

async function html(path: string): Promise<string> {
  const response = await fetch(base + path);
  return (await response.text()).replaceAll("<!-- -->", "");
}

function marker(page: string, name: string): string {
  const match = page.match(new RegExp(`data-marker="${name}">([^<]*)<`));
  return match ? match[1] : "(missing)";
}

function builtAt(page: string): string {
  return marker(page, "built").replace("Built at ", "").slice(11, 23);
}

function noteTexts(page: string): string[] {
  return [...page.matchAll(/<li>([^<]*)<form/g)].map((match) => match[1]);
}

// Submit a form the way a browser without JavaScript would:
// a multipart POST holding every hidden field of that form plus the visible fields.
async function submitForm(page: string, formIndex: number, fields: Record<string, string>): Promise<Response> {
  const forms = page.split("<form ").slice(1).map((chunk) => chunk.split("</form>")[0]);
  const body = new FormData();
  for (const input of forms[formIndex].matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) {
    body.append(input[1], (input[2] ?? "").replaceAll("&quot;", '"'));
  }
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return fetch(base + "/", { method: "POST", body });
}

// 1. Sequential versus parallel awaits.
const waterfall = await html("/waterfall");
console.log(`/waterfall: ${marker(waterfall, "sequential")}; ${marker(waterfall, "parallel")}`);

// 2. Streaming: when does the first byte arrive, and when does the last one?
const started = performance.now();
const response = await fetch(base + "/stream");
const reader = response.body!.getReader();
const decoder = new TextDecoder();
let text = "";
let firstChunkMs = -1;
for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  if (firstChunkMs < 0) firstChunkMs = Math.round(performance.now() - started);
  text += decoder.decode(value);
}
const totalMs = Math.round(performance.now() - started);
console.log(`/stream: first chunk after ${firstChunkMs} ms, whole page after ${totalMs} ms`);
console.log(`/stream: first chunk had the Loading fallback: ${text.includes("Loading notes...")}`);

// 3. fetch() inside a Server Component.
console.log(`/via-fetch: ${marker(await html("/via-fetch"), "count")}`);

// 4. Server action: add, reject, delete.
const before = await html("/");
console.log(`GET /  built ${builtAt(before)}  notes ${JSON.stringify(noteTexts(before))}`);

const bad = await submitForm(before, 2, { text: "   " });
console.log(`POST empty text -> HTTP ${bad.status}; page says: ${(await bad.text()).includes("Text is required.")}`);
const unchanged = await html("/");
console.log(`GET /  built ${builtAt(unchanged)}  (same copy: nothing was revalidated)`);

const good = await submitForm(before, 2, { text: "Write the lesson" });
console.log(`POST valid text -> HTTP ${good.status}`);
const after = await html("/");
console.log(`GET /  built ${builtAt(after)}  notes ${JSON.stringify(noteTexts(after))}`);

const removed = await submitForm(after, 0, {});
console.log(`POST delete first note -> HTTP ${removed.status}`);
const last = await html("/");
console.log(`GET /  built ${builtAt(last)}  notes ${JSON.stringify(noteTexts(last))}`);

export {};
