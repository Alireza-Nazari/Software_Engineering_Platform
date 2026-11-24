import { MutationObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import { createServer, sleep, titles } from "./fixture.ts";

// Two quick clicks. Only the last mutation to settle should refetch.
const server = createServer();
const client = new QueryClient();
const key = ["issues"];
const list = new QueryObserver(client, { queryKey: key, queryFn: () => server.getIssues(), staleTime: Infinity });
const unsubscribe = list.subscribe(() => {});
await list.refetch();

const mutationKey = ["close-issue"];
const options = {
  mutationKey,
  mutationFn: (id: number) => server.closeIssue(id),
  onSettled: () => {
    // Still counts itself, so 1 means "no other close is running".
    if (client.isMutating({ mutationKey }) === 1) return client.invalidateQueries({ queryKey: key });
  },
};
await Promise.all([new MutationObserver(client, options).mutate(1), new MutationObserver(client, options).mutate(2)]);
console.log("reads in total:", server.calls.reads);
console.log("cached list:", titles(client.getQueryData(key)));
unsubscribe();
client.clear();
