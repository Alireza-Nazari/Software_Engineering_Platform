// Test block copied from exercises.yaml; no dependencies. Run: cat answer.mjs load-title.tests.mjs > combined.mjs && node combined.mjs
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
async function captureFailure(operation) {
  try { await operation(); } catch (error) { return error; }
  throw new Error("Expected rejection, received success");
}
async function test_success_and_forwarded_url() {
  const response = new Response('{"title":"Water plants"}', { status: 201 });
  const title = await loadTitle("/tasks/4", async (url) => {
    assert(url === "/tasks/4", "The request URL must be forwarded");
    return response;
  });
  assert(title === "Water plants", "Return the title");
  assert(response.bodyUsed, "Consume the response body");
}
async function test_status_before_parsing() {
  for (const status of [404, 503]) {
    const response = new Response("not JSON", { status });
    const error = await captureFailure(() => loadTitle("/task", async () => response));
    assert(error.message === "HTTP " + status, "Preserve the HTTP status");
    assert(!response.bodyUsed, "Check status before parsing the error body");
  }
}
async function test_invalid_shapes() {
  for (const body of ['null', '[]', '"task"', '{}', '{"title":7}']) {
    const error = await captureFailure(() => loadTitle("/task", async () => new Response(body)));
    assert(error.message === "Expected a task with a string title", "Reject wrong shape: " + body);
  }
}
async function test_original_failures_survive() {
  const requestError = new TypeError("offline fixture");
  const caught = await captureFailure(() => loadTitle("/task", async () => { throw requestError; }));
  assert(caught === requestError, "Preserve the original request error");
  const parseError = await captureFailure(() => loadTitle("/task", async () => new Response("broken")));
  assert(parseError instanceof SyntaxError, "Preserve JSON parsing failure");
}
await test_success_and_forwarded_url();
await test_status_before_parsing();
await test_invalid_shapes();
await test_original_failures_survive();
