import { findTask, removeTask } from "@/lib/tasks";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const task = findTask(Number(id));
  if (!task) return Response.json({ error: "Task not found." }, { status: 404 });
  return Response.json(task);
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!removeTask(Number(id))) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }
  return new Response(null, { status: 204 });
}
