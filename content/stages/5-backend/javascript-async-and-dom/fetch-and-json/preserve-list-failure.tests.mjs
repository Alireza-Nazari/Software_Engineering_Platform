// Test block copied from exercises.yaml; no dependencies. Run: cat answer.mjs preserve-list-failure.tests.mjs > combined.mjs && node combined.mjs
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
async function captureFailure(operation) {
  try { await operation(); } catch (error) { return error; }
  throw new Error("Expected rejection, received success");
}
async function test_empty_and_nonempty_success() {
  for (const body of ['[]', '[{"title":"Water plants"}]']) {
    const value = await loadTasks("/tasks", async (url) => {
      assert(url === "/tasks", "Forward the URL");
      return new Response(body);
    });
    assert(JSON.stringify(value) === body, "Preserve the actual successful array");
  }
}
async function test_http_error_with_valid_json() {
  const error = await captureFailure(() => loadTasks("/tasks", async () => new Response("[]", { status: 503 })));
  assert(error.message === "HTTP 503", "An error response is not empty success");
}
async function test_request_and_parsing_errors() {
  const original = new TypeError("offline fixture");
  const error = await captureFailure(() => loadTasks("/tasks", async () => { throw original; }));
  assert(error === original, "Do not swallow request failure");
  const parseError = await captureFailure(() => loadTasks("/tasks", async () => new Response("<html>Oops</html>")));
  assert(parseError instanceof SyntaxError, "Do not swallow malformed JSON");
  const emptyError = await captureFailure(() => loadTasks("/tasks", async () => new Response(null, { status: 204 })));
  assert(emptyError instanceof SyntaxError, "204 breaks this endpoint's JSON contract");
}
async function test_wrong_shape() {
  for (const body of ['null', '{}', '3']) {
    const error = await captureFailure(() => loadTasks("/tasks", async () => new Response(body)));
    assert(error.message === "Expected an array", "Validate the array contract");
  }
}
await test_empty_and_nonempty_success();
await test_http_error_with_valid_json();
await test_request_and_parsing_errors();
await test_wrong_shape();
