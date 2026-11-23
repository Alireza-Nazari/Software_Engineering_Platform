// Transform the value inside a Result
// Edit the implementation; leave the tests below unchanged.

type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

function mapResult<T, U>(result: Result<T>, fn: (value: T) => U): Result<U> {
  throw new Error("Implement mapResult");
}

// Automatic tests
function test_success_is_transformed(): void {
  const out = mapResult({ ok: true, value: 4 }, (n) => String(n * 2));
  if (!out.ok || out.value !== "8") throw new Error("A success must be transformed");
}
function test_failure_passes_through(): void {
  let calls = 0;
  const failed = (): Result<number> => ({ ok: false, error: "bad input" });
  const input = failed();
  const out = mapResult(input, (n) => {
    calls += 1;
    return n + 1;
  });
  if (out.ok || out.error !== "bad input") throw new Error("Failures keep their error");
  if (calls !== 0) throw new Error("fn must not run on a failure");
}
function test_falsy_results_stay_successes(): void {
  const zero = mapResult({ ok: true, value: "x" }, () => 0);
  const no = mapResult({ ok: true, value: "x" }, () => false);
  const empty = mapResult({ ok: true, value: "x" }, () => "");
  if (!zero.ok || zero.value !== 0) throw new Error("Zero is a valid value");
  if (!no.ok || no.value !== false) throw new Error("False is a valid value");
  if (!empty.ok || empty.value !== "") throw new Error("Empty text is a valid value");
}
function test_fn_runs_once(): void {
  let calls = 0;
  mapResult({ ok: true, value: 1 }, (n) => {
    calls += 1;
    return n;
  });
  if (calls !== 1) throw new Error("fn must run exactly once");
}
test_success_is_transformed();
test_failure_passes_through();
test_falsy_results_stay_successes();
test_fn_runs_once();
console.log("result tests passed");
