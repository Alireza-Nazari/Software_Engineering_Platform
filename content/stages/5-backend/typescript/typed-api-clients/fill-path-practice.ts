// Fill the {name} slots of a path template
// Edit the implementation; leave the tests below unchanged.

function fillPath(template: string, params: Record<string, string | number>): string {
  throw new Error("Implement fillPath");
}

// Automatic tests
function test_one_slot(): void {
  const got = fillPath("/tasks/{taskId}", { taskId: 42 });
  if (got !== "/tasks/42") throw new Error(`Expected /tasks/42 but got ${got}`);
}
function test_two_slots(): void {
  const got = fillPath("/projects/{projectId}/tasks/{taskId}", { projectId: "web", taskId: 7 });
  if (got !== "/projects/web/tasks/7") throw new Error(`Expected /projects/web/tasks/7 but got ${got}`);
}
function test_value_is_escaped(): void {
  const got = fillPath("/tags/{name}", { name: "a/b c" });
  if (got !== "/tags/a%2Fb%20c") throw new Error(`Expected /tags/a%2Fb%20c but got ${got}`);
}
function test_no_slots(): void {
  if (fillPath("/tasks", {}) !== "/tasks") throw new Error("A template without slots stays unchanged");
}
function test_zero_is_a_value(): void {
  if (fillPath("/tasks/{taskId}", { taskId: 0 }) !== "/tasks/0") throw new Error("0 is a real id");
}
function test_missing_value_throws(): void {
  let threw = false;
  try {
    fillPath("/tasks/{taskId}", {});
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("A missing path value must throw");
}
test_one_slot();
test_two_slots();
test_value_is_escaped();
test_no_slots();
test_zero_is_a_value();
test_missing_value_throws();
console.log("fillPath tests passed");
