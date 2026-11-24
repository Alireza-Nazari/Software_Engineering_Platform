import { MutationObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import { createServer, titles, type Issue } from "./fixture.ts";

const server = createServer();
const client = new QueryClient();
const key = ["issues"];

const list = new QueryObserver(client, { queryKey: key, queryFn: () => server.getIssues(), staleTime: Infinity });
const unsubscribe = list.subscribe(() => {});
await list.refetch();

const closeIssue = new MutationObserver(client, {
  mutationFn: (id: number) => server.closeIssue(id), // the reply is the updated Issue
  // No request here: copy the server's reply into the cached list.
  onSuccess: (updated: Issue) =>
    client.setQueryData<Issue[]>(key, (old) => old?.map((issue) => (issue.id === updated.id ? updated : issue))),
});

await closeIssue.mutate(1);
console.log("reads in total:", server.calls.reads);
console.log("cached list:", titles(client.getQueryData(key)));

unsubscribe();
client.clear();
