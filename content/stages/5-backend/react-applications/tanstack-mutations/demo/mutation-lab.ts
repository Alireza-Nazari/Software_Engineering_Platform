import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { createServer, titles } from "./fixture.ts";

const server = createServer();
const client = new QueryClient();
const key = ["issues"];
await client.query({ queryKey: key, queryFn: () => server.getIssues(), staleTime: Infinity });

const closeIssue = new MutationObserver(client, {
  mutationFn: (id: number) => server.closeIssue(id),
});
const log: string[] = [];
closeIssue.subscribe((state) => log.push(state.status));

console.log("before:", closeIssue.getCurrentResult().status);
await closeIssue.mutate(1);
console.log("statuses seen:", log.join(" -> "));
console.log("server writes:", server.calls.writes);
console.log("cached list:", titles(client.getQueryData(key)));
client.clear();
