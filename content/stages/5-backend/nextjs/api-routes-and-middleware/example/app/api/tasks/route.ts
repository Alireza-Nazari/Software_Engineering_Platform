import type { NextRequest } from "next/server";
import { addTask, listTasks } from "@/lib/tasks";

// GET /api/tasks or /api/tasks?done=true
export async function GET(request: NextRequest) {
  const done = request.nextUrl.searchParams.get("done");
  let tasks = listTasks();
  if (done !== null) tasks = tasks.filter((t) => t.done === (done === "true"));
  return Response.json({ tasks });
}

// POST /api/tasks with a JSON body: { "title": "..." }
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON." }, { status: 400 });
  }
  const title = (body as { title?: unknown } | null)?.title;
  if (typeof title !== "string" || title.trim() === "") {
    return Response.json({ error: "title must be a non-empty string." }, { status: 400 });
  }
  const task = addTask(title.trim());
  return Response.json(task, { status: 201, headers: { Location: `/api/tasks/${task.id}` } });
}
