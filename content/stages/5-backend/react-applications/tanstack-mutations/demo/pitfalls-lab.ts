import { MutationObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import { createServer, sleep, titles, type Issue } from "./fixture.ts";

// A refresh is already on its way when the user clicks. Does the optimistic update survive it?
async function run(withCancel: boolean): Promise<string[]> {
  const server = createServer(30, 20); // reads are slow: the old answer lands at t=30
  const client = new QueryClient();
  const key = ["issues"];
  const list = new QueryObserver(client, { queryKey: key, queryFn: () => server.getIssues(), staleTime: Infinity });
  const unsubscribe = list.subscribe(() => {});
  await list.refetch();

  const closeIssue = new MutationObserver(client, {
    mutationFn: (id: number) => server.closeIssue(id),
    onMutate: async (id: number) => {
      if (withCancel) await client.cancelQueries({ queryKey: key });
      client.setQueryData<Issue[]>(key, (old) =>
        old?.map((issue) => (issue.id === id ? { ...issue, status: "closed" } : issue)),
      );
    },
  });

  const seen: string[] = [];
  const refresh = list.refetch(); // t=0: the server snapshots "both open", answer arrives at t=30
  await sleep(5);
  const write = closeIssue.mutate(1); // t=5: optimistic update runs here
  await sleep(5);
  seen.push(`t=10  ${titles(client.getQueryData(key))}`); // the optimistic update is on screen
  await sleep(35); // t=45: the old read has landed and the write has finished
  seen.push(`t=45  ${titles(client.getQueryData(key))}`);
  await Promise.allSettled([refresh, write]);
  unsubscribe();
  client.clear();
  return seen;
}

console.log("without cancelQueries:");
for (const line of await run(false)) console.log(" ", line);
console.log("with cancelQueries:");
for (const line of await run(true)) console.log(" ", line);
