export type Task = { id: number; title: string; done: boolean };

// One shared store per server process. Data is lost when the server restarts.
const store = globalThis as unknown as { tasks?: Task[]; nextId?: number };
store.tasks ??= [
  { id: 1, title: "Read the route.js docs", done: true },
  { id: 2, title: "Write a proxy.ts", done: false },
];
store.nextId ??= 3;

export function listTasks(): Task[] {
  return store.tasks!;
}

export function findTask(id: number): Task | undefined {
  return store.tasks!.find((t) => t.id === id);
}

export function addTask(title: string): Task {
  const task = { id: store.nextId!++, title, done: false };
  store.tasks!.push(task);
  return task;
}

export function removeTask(id: number): boolean {
  const before = store.tasks!.length;
  store.tasks = store.tasks!.filter((t) => t.id !== id);
  return store.tasks.length < before;
}
