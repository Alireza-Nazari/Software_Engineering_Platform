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
    await client.cancelQueries({ queryKey: key }); // stop an older read from overwriting our guess
    const previous = client.getQueryData<Issue[]>(key); // snapshot, kept for a rollback
    client.setQueryData<Issue[]>(key, (old) =>
      old?.map((issue) => (issue.id === id ? { ...issue, status: "closed" } : issue)),
    );
    return { previous }; // becomes onError's third argument
  },
  onSettled: () => client.invalidateQueries({ queryKey: key }),
});

const pending = closeIssue.mutate(1);
await sleep(5); // the request is still in flight
console.log("while the server works:", titles(client.getQueryData(key)));
console.log("mutation status:", closeIssue.getCurrentResult().status);
await pending;
console.log("after the server answers:", titles(client.getQueryData(key)));
console.log("reads in total:", server.calls.reads);

unsubscribe();
client.clear();
