import { MutationObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import { createServer, titles } from "./fixture.ts";

const server = createServer();
const client = new QueryClient();
const key = ["issues"];

// A screen is showing the list. Subscribing an observer makes the query "active".
const list = new QueryObserver(client, { queryKey: key, queryFn: () => server.getIssues(), staleTime: Infinity });
const unsubscribe = list.subscribe(() => {});
await list.refetch();
console.log("reads after first load:", server.calls.reads);

const closeIssue = new MutationObserver(client, {
  mutationFn: (id: number) => server.closeIssue(id),
  // Returning the promise makes the mutation wait until the refetch has finished.
  onSuccess: () => client.invalidateQueries({ queryKey: ["issues"] }),
});
await closeIssue.mutate(1);
console.log("reads after write and invalidate:", server.calls.reads);
console.log("cached list:", titles(client.getQueryData(key)));

unsubscribe();
client.clear();
