import { MutationObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import { createServer, sleep, titles, type Issue } from "./fixture.ts";

const server = createServer();
const client = new QueryClient();
const key = ["issues"];

const list = new QueryObserver(client, { queryKey: key, queryFn: () => server.getIssues(), staleTime: Infinity });
const unsubscribe = list.subscribe(() => {});
await list.refetch();

const closeIssue = new MutationObserver(client, {
  mutationFn: (id: number) => server.closeIssue(id),
  onMutate: async (id: number) => {
    await client.cancelQueries({ queryKey: key });
    const previous = client.getQueryData<Issue[]>(key);
    client.setQueryData<Issue[]>(key, (old) =>
      old?.map((issue) => (issue.id === id ? { ...issue, status: "closed" } : issue)),
    );
    return { previous };
  },
  onError: (_error, _id, context) => {
    // Put the saved snapshot back so the screen stops claiming the write worked.
    client.setQueryData(key, context?.previous);
  },
  onSettled: () => client.invalidateQueries({ queryKey: key }),
});

server.failNextWrite = true;
const pending = closeIssue.mutate(1).catch((error: Error) => error.message);
await sleep(5);
console.log("during the request:", titles(client.getQueryData(key)));
console.log("mutation error:", await pending);
console.log("after rollback and refetch:", titles(client.getQueryData(key)));
console.log("mutation status:", closeIssue.getCurrentResult().status);

unsubscribe();
client.clear();
