// A toy lockfile scanner. It reads a lockfile (v3 shape), checks each package
// against a small advisory list, and prints the dependency path that pulled it in.
// Real tools (npm audit, OSV-Scanner) do the same job with the full advisory database.

const lock = {
  packages: {
    "": { dependencies: { "web-app-kit": "^2.0.0", "date-fmt": "^1.4.0" } },
    "node_modules/web-app-kit": { version: "2.3.1", dependencies: { "arg-reader": "^1.2.0" } },
    "node_modules/date-fmt": { version: "1.4.2" },
    "node_modules/arg-reader": { version: "1.2.5" },
  },
};

// Invented advisories for this lab: a package, the first version that fixes it.
const advisories = [
  { id: "LAB-0001", name: "arg-reader", fixedIn: "1.2.6", note: "prototype pollution" },
  { id: "LAB-0002", name: "date-fmt", fixedIn: "1.4.2", note: "regex slowdown" },
];

// Compare "1.2.5" and "1.2.6" part by part. Returns -1, 0 or 1.
function compare(a, b) {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  }
  return 0;
}

// Find who depends on whom, starting from the root package.json entry.
function pathTo(target) {
  const queue = [[Object.keys(lock.packages[""].dependencies), []]];
  while (queue.length) {
    const [names, trail] = queue.shift();
    for (const name of names) {
      const next = [...trail, name];
      if (name === target) return next;
      const entry = lock.packages[`node_modules/${name}`];
      if (entry?.dependencies) queue.push([Object.keys(entry.dependencies), next]);
    }
  }
  return [];
}

for (const adv of advisories) {
  const entry = lock.packages[`node_modules/${adv.name}`];
  const hit = entry && compare(entry.version, adv.fixedIn) < 0;
  const verdict = hit ? `VULNERABLE (${adv.note}), fix in ${adv.fixedIn}` : "ok";
  console.log(`${adv.id} ${adv.name}@${entry.version}: ${verdict}`);
  if (hit) console.log(`  path: ${pathTo(adv.name).join(" > ")}`);
}
