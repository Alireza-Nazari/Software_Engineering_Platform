// Repair only saveAll and loadPair. Keep the checks below unchanged.

/** @param {number[]} items @param {(item: number) => Promise<void>} save */
async function saveAll(items, save) {
  for (const item of items) {
    await save(item);
    return;
  }
}

/** @param {() => Promise<string>} first @param {() => Promise<string>} second */
async function loadPair(first, second) {
  const firstValue = await first();
  const secondValue = await second();
  return [firstValue, secondValue];
}

// Automatic checks: failures are expected until the functions are repaired.

async function test_save_all_in_order() {
  const events = [];
  await saveAll([3, 8], async item => {
    events.push(`start ${item}`);
    await Promise.resolve();
    events.push(`finish ${item}`);
  });
  if (events.join("|") !== "start 3|finish 3|start 8|finish 8") {
    throw new Error("Save every item, completing each before starting the next");
  }
}
async function test_save_empty() {
  let calls = 0;
  const value = await saveAll([], async () => { calls += 1; });
  if (calls !== 0 || value !== undefined) {
    throw new Error("Empty input must succeed without saving anything");
  }
}
async function test_save_rejects_and_stops() {
  const seen = [];
  const failure = new Error("disk full");
  let caught;
  try {
    await saveAll([3, 8, 9], async item => {
      seen.push(item);
      if (item === 8) throw failure;
    });
  } catch (error) {
    caught = error;
  }
  if (caught !== failure || seen.join(",") !== "3,8") {
    throw new Error("Propagate the second save's error and never start the third");
  }
}

async function test_pair_starts_both() {
  let release = () => {};
  const gate = new Promise(resolve => { release = () => resolve("A"); });
  const starts = [];
  const completion = loadPair(
    () => { starts.push("first"); return gate; },
    () => { starts.push("second"); return Promise.resolve("B"); },
  );
  const startedTogether = starts.join(",") === "first,second";
  release();
  const result = await completion;
  if (!startedTogether || starts.join(",") !== "first,second") {
    throw new Error("Call both readers exactly once before the first result arrives");
  }
  if (result.join(",") !== "A,B") throw new Error("Return both results in input order");
}
async function test_pair_preserves_order() {
  let finishFirst = () => {};
  const firstResult = new Promise(resolve => { finishFirst = () => resolve("slow"); });
  const secondResult = Promise.resolve("fast");
  const completion = loadPair(() => firstResult, () => secondResult);
  finishFirst();
  if ((await completion).join(",") !== "slow,fast") {
    throw new Error("Result order must follow inputs, not completion order");
  }
}
async function test_pair_propagates_failure() {
  for (const failingSide of ["first", "second"]) {
    const failure = new Error(failingSide);
    let caught;
    try {
      await loadPair(
        async () => { if (failingSide === "first") throw failure; return "A"; },
        async () => { if (failingSide === "second") throw failure; return "B"; },
      );
    } catch (error) {
      caught = error;
    }
    if (caught !== failure) throw new Error("Preserve rejection from either reader");
  }
}

const checks = [
  test_save_all_in_order,
  test_save_empty,
  test_save_rejects_and_stops,
  test_pair_starts_both,
  test_pair_preserves_order,
  test_pair_propagates_failure,
];
let passed = 0;
for (const check of checks) {
  try {
    await check();
    passed += 1;
    console.log(`PASS ${check.name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`FAIL ${check.name}: ${message}`);
  }
}
console.log(`${passed}/${checks.length} checks passed`);
