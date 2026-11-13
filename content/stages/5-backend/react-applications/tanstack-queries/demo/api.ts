export type Status = "open" | "closed";
export type Issue = { id: number; title: string; status: Status };
export type Transport = (url: string, init: RequestInit) => Promise<Response>;

export function issueKey(projectId: number, status: Status) {
  return ["projects", projectId, "issues", { status }] as const;
}

function isIssue(value: unknown): value is Issue {
  if (typeof value !== "object" || value === null) return false;
  return "id" in value && typeof value.id === "number"
    && "title" in value && typeof value.title === "string"
    && "status" in value && (value.status === "open" || value.status === "closed");
}

export async function getIssues(
  projectId: number,
  status: Status,
  signal: AbortSignal,
  transport: Transport = fetch,
): Promise<Issue[]> {
  const response = await transport(
    `/api/projects/${projectId}/issues?status=${status}`, { signal },
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data: unknown = await response.json();
  if (!Array.isArray(data) || !data.every(isIssue)) {
    throw new Error("Invalid issue response");
  }
  return data;
}
