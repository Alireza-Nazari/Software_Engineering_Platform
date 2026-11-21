import { QueryClient, QueryObserver } from "@tanstack/react-query";
import type { Status } from "./api.ts";

let calls = 0;
const options = {
  queryKey: ["issue", 1],
  queryFn: async () => { calls += 1; return "Fix login"; },
  staleTime: Infinity,
};
for (let render = 0; render < 2; render += 1) {
  const client = new QueryClient();
  await client.query(options);
  client.clear();
}
console.log("new client per render, calls:", calls);
calls = 0;
const client = new QueryClient();
await client.query(options);
await client.query(options);
console.log("shared client, calls:", calls);
client.clear();

let status: Status = "open";
const observer = new QueryObserver(client, {
  queryKey: ["issues", { status: "open" }],
  queryFn: async () => `${status} results`,
  enabled: false,
});
const unsubscribe = observer.subscribe(() => {});
await observer.refetch();
console.log("before:", observer.getCurrentQuery().queryHash, observer.getCurrentResult().data);
status = "closed";
await observer.refetch();
console.log("after:", observer.getCurrentQuery().queryHash, observer.getCurrentResult().data);
console.log("entries after refetch:", client.getQueryCache().getAll().length);
const closed = new QueryObserver(client, {
  queryKey: ["issues", { status: "closed" }],
  queryFn: async () => "closed results",
  enabled: false,
});
console.log("closed-key observer data:", closed.getCurrentResult().data ?? "none");
closed.destroy();
unsubscribe();
client.clear();
