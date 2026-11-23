// Repair a run-time check for the generated Task type
// The check below lets a wrong response through. Fix isTask; leave the tests unchanged.

type Task = {
  id: number;
  title: string;
  status: "open" | "done";
  dueDate?: string;
};

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  return "id" in value && "title" in value && "status" in value;
}

// Automatic tests
function test_accepts_a_valid_task(): void {
  if (!isTask({ id: 1, title: "Write", status: "open" })) throw new Error("A valid task must pass");
}
function test_accepts_optional_due_date(): void {
  if (!isTask({ id: 1, title: "Write", status: "done", dueDate: "2026-12-01" })) throw new Error("dueDate is allowed");
}
function test_rejects_string_id(): void {
  if (isTask({ id: "1", title: "Write", status: "open" })) throw new Error("A string id is a contract violation");
}
function test_rejects_unknown_status(): void {
  if (isTask({ id: 1, title: "Write", status: "finished" })) throw new Error("finished is not in the enum");
}
function test_rejects_missing_title(): void {
  if (isTask({ id: 1, status: "open" })) throw new Error("title is required");
}
function test_rejects_non_objects(): void {
  if (isTask(null) || isTask("task") || isTask(7)) throw new Error("Only objects can be tasks");
}
function test_rejects_bad_due_date_type(): void {
  if (isTask({ id: 1, title: "Write", status: "open", dueDate: 20261201 })) throw new Error("dueDate must be a string");
}
test_accepts_a_valid_task();
test_accepts_optional_due_date();
test_rejects_string_id();
test_rejects_unknown_status();
test_rejects_missing_title();
test_rejects_non_objects();
test_rejects_bad_due_date_type();
console.log("isTask tests passed");
