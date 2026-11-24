import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Issue } from "./fixture.ts";

declare function getIssues(projectId: number): Promise<Issue[]>;
declare function closeIssue(issueId: number): Promise<Issue>;

export function IssueListViaUi({ projectId }: { projectId: number }) {
  const queryClient = useQueryClient();
  const key = ["projects", projectId, "issues"] as const;
  const { data = [] } = useQuery({ queryKey: key, queryFn: () => getIssues(projectId) });
  const close = useMutation({
    mutationFn: closeIssue,
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  return (
    <ul>
      {data.map((issue) => (
        <li key={issue.id}>
          {issue.title} ({issue.status}) <button onClick={() => close.mutate(issue.id)}>Close</button>
        </li>
      ))}
      {close.isPending && <li style={{ opacity: 0.5 }}>Closing issue {close.variables}...</li>}
    </ul>
  );
}
