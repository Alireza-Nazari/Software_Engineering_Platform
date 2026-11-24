import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Issue } from "./fixture.ts";

const client = new QueryClient();
const issuesKey = (projectId: number) => ["projects", projectId, "issues"] as const;

async function getIssues(projectId: number): Promise<Issue[]> {
  const response = await fetch(`/api/projects/${projectId}/issues`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function closeIssue(issueId: number): Promise<Issue> {
  const response = await fetch(`/api/issues/${issueId}/close`, { method: "POST" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function CloseButton({ projectId, issue }: { projectId: number; issue: Issue }) {
  const queryClient = useQueryClient();
  const close = useMutation({
    mutationFn: closeIssue,
    onMutate: async (issueId: number) => {
      await queryClient.cancelQueries({ queryKey: issuesKey(projectId) });
      const previous = queryClient.getQueryData<Issue[]>(issuesKey(projectId));
      queryClient.setQueryData<Issue[]>(issuesKey(projectId), (old) =>
        old?.map((item) => (item.id === issueId ? { ...item, status: "closed" } : item)),
      );
      return { previous };
    },
    onError: (_error, _issueId, context) => {
      queryClient.setQueryData(issuesKey(projectId), context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: issuesKey(projectId) }),
  });

  return (
    <>
      <button disabled={close.isPending || issue.status === "closed"} onClick={() => close.mutate(issue.id)}>
        Close
      </button>
      {close.isError && <span role="alert">Could not close: {close.error.message}</span>}
    </>
  );
}

function IssueList({ projectId }: { projectId: number }) {
  const { data, isPending, isError } = useQuery({ queryKey: issuesKey(projectId), queryFn: () => getIssues(projectId) });
  if (isPending) return <p>Loading issues</p>;
  if (isError && !data) return <p>Could not load issues</p>;
  return (
    <ul>
      {data!.map((issue) => (
        <li key={issue.id}>
          {issue.title} ({issue.status}) <CloseButton projectId={projectId} issue={issue} />
        </li>
      ))}
    </ul>
  );
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <IssueList projectId={7} />
    </QueryClientProvider>
  );
}
