import { keepPreviousData, QueryClient, QueryObserver } from "@tanstack/react-query";
import { getIssues, issueKey } from "./api.ts";
import type { Status } from "./api.ts";
import { demoTransport } from "./fixture.ts";

const client = new QueryClient();
const options = (status: Status) => ({
  queryKey: issueKey(7, status),
  queryFn: ({ signal }: { signal: AbortSignal }) => getIssues(7, status, signal, demoTransport),
  staleTime: 30_000,
  placeholderData: keepPreviousData,
});
const observer = new QueryObserver(client, options("open"));
const unsubscribe = observer.subscribe(() => {});
await client.query(options("open"));
observer.setOptions(options("closed"));
function show(label: string) {
  const result = observer.getCurrentResult();
  console.log(label, "isPlaceholderData:", result.isPlaceholderData, "data:", result.data?.[0]?.title);
}
show("switch:");
console.log("closed cache while loading:", client.getQueryData(issueKey(7, "closed")) ?? "none");
await client.query(options("closed"));
show("loaded:");
unsubscribe();
client.clear();
