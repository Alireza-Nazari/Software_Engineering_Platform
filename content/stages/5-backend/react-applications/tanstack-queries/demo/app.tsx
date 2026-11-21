import { useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { getIssues, issueKey } from "./api.ts";
import type { Status } from "./api.ts";
import { demoTransport, fixture } from "./fixture.ts";

const client = new QueryClient(); // One client for this browser application.

function Issues({ projectId, status }: { projectId: number; status: Status }) {
  const query = useQuery({
    queryKey: issueKey(projectId, status),
    queryFn: ({ signal }) => getIssues(projectId, status, signal, demoTransport),
    staleTime: 30_000,
    gcTime: 300_000,
    retry: false,
  });

  if (query.isPending) {
    return <p role="status">{query.fetchStatus === "paused" ? "Waiting for a connection" : "Loading issues"}</p>;
  }

  const refresh = <button disabled={query.isFetching} onClick={() => void query.refetch()}>Refresh</button>;
  if (query.data === undefined) {
    return <section><p role="alert">Could not load: {query.error?.message}</p>{refresh}</section>;
  }

  return <section>
    {refresh}
    {query.isFetching && <p role="status">Updating issues</p>}
    {query.isError && <p role="alert">Update failed: {query.error.message}. Showing saved data.</p>}
    {query.data.length === 0
      ? <p>No issues found</p>
      : <ul>{query.data.map((issue) => <li key={issue.id}>{issue.title}</li>)}</ul>}
  </section>;
}

function App() {
  const [projectId, setProjectId] = useState(7);
  const [status, setStatus] = useState<Status>("open");
  const [visible, setVisible] = useState(true);
  return <main>
    <h1>Issue query laboratory</h1>
    <label>Project <select value={projectId} onChange={(event) => setProjectId(Number(event.target.value))}>
      <option value={7}>7: Academy</option><option value={8}>8: Empty</option>
    </select></label>
    <label>Status <select value={status} onChange={(event) => setStatus(event.target.value as Status)}>
      <option value="open">Open</option><option value="closed">Closed</option>
    </select></label>
    <label><input type="checkbox" onChange={(event) => { fixture.fail = event.target.checked; }} />Fail fixture requests</label>
    <button onClick={() => setVisible(!visible)}>{visible ? "Hide list" : "Show list"}</button>
    {visible && <Issues projectId={projectId} status={status} />}
  </main>;
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");
createRoot(root).render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
