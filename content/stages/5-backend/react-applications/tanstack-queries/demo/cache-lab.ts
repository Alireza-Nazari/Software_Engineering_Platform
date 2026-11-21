import { QueryClient } from "@tanstack/react-query";

const client = new QueryClient();
let calls = 0;
async function readTitle(): Promise<string> {
  calls += 1;
  return "Fix login";
}
const options = { queryKey: ["issue", 1], queryFn: readTitle, staleTime: Infinity };
console.log(await client.query(options));
console.log(await client.query(options));
console.log("calls:", calls);
client.clear();
