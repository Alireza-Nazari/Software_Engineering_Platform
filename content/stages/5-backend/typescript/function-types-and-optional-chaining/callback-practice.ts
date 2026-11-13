// Apply a transform and report its result
// Edit the implementation; leave the tests below unchanged.

type Transform = (value: number) => number;
type Reporter = (result: number) => void;

function applyAndReport(value: number, transform: Transform, report?: Reporter): number {
  throw new Error("Implement applyAndReport");
}

// Automatic tests
function test_without_reporter(): void {
  let calls = 0;
  const result = applyAndReport(6, (value) => {
    calls += 1;
    return value * 2;
  });
  if (result !== 12 || calls !== 1) {
    throw new Error("Transform exactly once even without a reporter");
  }
}
function test_reports_transformed_value(): void {
  const seen: number[] = [];
  const result = applyAndReport(5, (value) => value + 2, (value) => { seen.push(value); });
  if (result !== 7 || seen.length !== 1 || seen[0] !== 7) {
    throw new Error("Report exactly the transformed result once");
  }
}
function test_zero_survives(): void {
  const seen: number[] = [];
  const result = applyAndReport(8, () => 0, (value) => { seen.push(value); });
  if (result !== 0 || seen.length !== 1 || seen[0] !== 0) {
    throw new Error("Zero must be returned and reported once");
  }
  if (applyAndReport(8, () => 0) !== 0) throw new Error("Keep zero without a reporter too");
}
function test_transform_runs_once_before_report(): void {
  const events: string[] = [];
  applyAndReport(2, (value) => {
    events.push("transform");
    return value;
  }, () => { events.push("report"); });
  if (events.join(",") !== "transform,report") throw new Error("Incorrect call count or order");
}
function test_reporter_error_propagates(): void {
  const failure = new Error("Reporter failed");
  let caught = false;
  try {
    applyAndReport(1, (value) => value, () => { throw failure; });
  } catch (error) {
    if (error !== failure) throw error;
    caught = true;
  }
  if (!caught) throw new Error("Optional calls must not swallow reporter errors");
}
function test_failed_transform_skips_reporter(): void {
  const failure = new Error("Transform failed");
  let reported = false;
  let caught = false;
  try {
    applyAndReport(1, () => { throw failure; }, () => { reported = true; });
  } catch (error) {
    if (error !== failure) throw error;
    caught = true;
  }
  if (!caught || reported) throw new Error("Propagate transform errors without reporting");
}
test_without_reporter();
test_reports_transformed_value();
test_zero_survives();
test_transform_runs_once_before_report();
test_reporter_error_propagates();
test_failed_transform_skips_reporter();
console.log("callback tests passed");
