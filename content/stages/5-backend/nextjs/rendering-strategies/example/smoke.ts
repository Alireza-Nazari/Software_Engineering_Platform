// Run against a production server: npm run build, then npm run start, then npm run smoke.
const base = process.env.LAB_URL ?? "http://127.0.0.1:3110";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function html(path: string): Promise<string> {
  const response = await fetch(base + path);
  return (await response.text()).replaceAll("<!-- -->", "");
}

function stamp(page: string): string {
  const match = page.match(/(?:Rendered|Fetched) at ([0-9T:.\-]+Z)/);
  return match ? match[1].slice(11, 23) : "none in HTML";
}

for (const path of ["/ssg", "/ssr"]) {
  const first = stamp(await html(path));
  await sleep(1100);
  const second = stamp(await html(path));
  console.log(`${path}: first=${first} second=${second} same=${first === second}`);
}

console.log("/isr, one request per second (revalidate = 3):");
for (let second = 0; second <= 9; second++) {
  const copy = stamp(await html("/isr"));
  console.log(`  t=${second}s answered at ${new Date().toISOString().slice(11, 23)} got a copy built at ${copy}`);
  await sleep(1000);
}

const csr = await html("/csr");
console.log(`/csr HTML has "Loading...": ${csr.includes("Loading...")}; has "Fetched at": ${csr.includes("Fetched at")}`);
const api = (await (await fetch(base + "/api/time")).json()) as { time: string };
console.log(`/api/time -> ${api.time}`);
console.log(`/products/2 -> ${(await html("/products/2")).includes("Product 2")}`);
const missing = await fetch(base + "/products/99");
console.log(`/products/99 -> HTTP ${missing.status}`);

export {};
