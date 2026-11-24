export type Issue = { id: number; title: string; status: "open" | "closed" };

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// A tiny in-memory "server". Every call takes a fixed time so the labs print the same output every run.
export function createServer(readMs = 20, writeMs = 20) {
  const issues: Issue[] = [
    { id: 1, title: "Fix login", status: "open" },
    { id: 2, title: "Update docs", status: "open" },
  ];
  const calls = { reads: 0, writes: 0 };
  const server = {
    calls,
    failNextWrite: false,
    async getIssues(): Promise<Issue[]> {
      calls.reads += 1;
      const snapshot = structuredClone(issues); // the answer is fixed when the request arrives
      await sleep(readMs);
      return snapshot;
    },
    async closeIssue(id: number): Promise<Issue> {
      calls.writes += 1;
      await sleep(writeMs);
      if (server.failNextWrite) {
        server.failNextWrite = false;
        throw new Error("HTTP 500");
      }
      const issue = issues.find((item) => item.id === id);
      if (!issue) throw new Error("HTTP 404");
      issue.status = "closed";
      return structuredClone(issue);
    },
  };
  return server;
}

export const titles = (list: Issue[] | undefined) =>
  list ? list.map((issue) => `${issue.title}:${issue.status}`).join(", ") : "(no data)";
