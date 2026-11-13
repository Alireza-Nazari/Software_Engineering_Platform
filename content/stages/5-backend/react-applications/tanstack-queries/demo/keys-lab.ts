import { QueryClient } from "@tanstack/react-query";

const client = new QueryClient();
async function read(projectId: number, includeId: boolean): Promise<string> {
  return client.query({
    queryKey: includeId ? ["project", projectId] : ["project"],
    queryFn: async () => `project ${projectId}`,
    staleTime: Infinity,
  });
}
console.log("broken:", await read(7, false), await read(8, false));
client.clear();
console.log("fixed:", await read(7, true), await read(8, true));
client.clear();
