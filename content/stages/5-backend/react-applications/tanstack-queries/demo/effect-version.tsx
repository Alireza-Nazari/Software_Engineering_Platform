import { useEffect, useState } from "react";
import { getIssues } from "./api.ts";
import type { Issue, Status } from "./api.ts";
import { demoTransport } from "./fixture.ts";

export function IssuesWithEffect({ projectId, status }: { projectId: number; status: Status }) {
  const [data, setData] = useState<Issue[] | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;
    setData(undefined);
    setError(null);
    setLoading(true);
    void getIssues(projectId, status, controller.signal, demoTransport)
      .then((issues) => { if (!ignore) setData(issues); })
      .catch((reason: unknown) => {
        if (ignore || (reason instanceof Error && reason.name === "AbortError")) return;
        setError(reason instanceof Error ? reason : new Error(String(reason)));
      })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [projectId, status]);

  if (loading) return <p role="status">Loading issues</p>;
  if (error) return <p role="alert">Could not load: {error.message}</p>;
  if (!data?.length) return <p>No issues found</p>;
  return <ul>{data.map((issue) => <li key={issue.id}>{issue.title}</li>)}</ul>;
}
