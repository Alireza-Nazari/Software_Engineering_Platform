import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { issueKey } from "./api.ts";

const client = new QueryClient();
const options = {
  queryKey: issueKey(7, "open"),
  queryFn: async () => "Fix login",
  staleTime: Infinity,
};
const list = new QueryObserver(client, options);
const count = new QueryObserver(client, options);
const stopList = list.subscribe(() => {});
const stopCount = count.subscribe(() => {});
await client.query(options);
const queries = client.getQueryCache().getAll();
console.log(queries.length, queries[0]!.queryHash, queries[0]!.getObserversCount());
stopList();
stopCount();
client.clear();
