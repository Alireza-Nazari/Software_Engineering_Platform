import assert from "node:assert/strict";
import { QueryClient, QueryObserver } from "@tanstack/react-query";

// Checks the claims in the "invalidation-reach" exercise and the lesson's invalidation table.
const client = new QueryClient();
const reads: string[] = [];
const keys = [
  ["projects", 7, "issues", { status: "open" }],
  ["projects", 7, "issues", { status: "closed" }],
  ["projects", 8, "issues", { status: "open" }],
  ["projects", 7, "members"],
];
const observers = keys.map((queryKey, index) =>
  new QueryObserver(client, {
    queryKey,
    queryFn: async () => { reads.push(String(index + 1)); return index; },
    staleTime: Infinity,
  }),
);
const stops = observers.slice(0, 2).map((observer) => observer.subscribe(() => {})); // queries 1 and 2 are on screen
await client.query({ queryKey: keys[2], queryFn: async () => { reads.push("3"); return 2; }, staleTime: Infinity });
await client.query({ queryKey: keys[3], queryFn: async () => { reads.push("4"); return 3; }, staleTime: Infinity });
await Promise.all(observers.slice(0, 2).map((observer) => observer.refetch()));
reads.length = 0;

const invalid = () => client.getQueryCache().getAll().map((query) => (query.state.isInvalidated ? "invalid" : "ok")).join(",");
await client.invalidateQueries({ queryKey: ["projects", 7, "issues"], refetchType: "none" });
assert.equal(invalid(), "invalid,invalid,ok,ok");
assert.deepEqual(reads, []);
await client.invalidateQueries({ queryKey: ["projects", 7, "issues"] });
assert.deepEqual(reads.sort(), ["1", "2"]);
console.log("Prefix invalidation matches queries 1 and 2; only active queries refetch; refetchType none only marks them stale.");

// Invalidating an inactive query marks it stale without a request.
reads.length = 0;
await client.invalidateQueries({ queryKey: ["projects", 8] });
assert.deepEqual(reads, []);
assert.equal(client.getQueryCache().find({ queryKey: keys[2] })!.state.isInvalidated, true);
console.log("An inactive query is only marked stale.");

stops.forEach((stop) => stop());
client.clear();
