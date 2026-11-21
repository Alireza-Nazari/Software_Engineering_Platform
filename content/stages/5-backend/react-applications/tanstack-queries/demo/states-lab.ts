import { QueryClient, QueryObserver } from "@tanstack/react-query";

const client = new QueryClient();
let fail = false;
const observer = new QueryObserver(client, {
  queryKey: ["issue", 1],
  queryFn: async (): Promise<string> => {
    if (fail) throw new Error("HTTP 503");
    return "Fix login";
  },
  enabled: false,
  retry: false,
});
const unsubscribe = observer.subscribe(() => {});
function show(label: string) {
  const result = observer.getCurrentResult();
  console.log(label, result.status, result.fetchStatus, result.data ?? "none");
}
show("disabled:");
const first = observer.refetch();
show("started:");
await first;
show("loaded:");
fail = true;
const second = observer.refetch();
show("refreshing:");
await second;
show("failed:");
unsubscribe();
client.clear();
