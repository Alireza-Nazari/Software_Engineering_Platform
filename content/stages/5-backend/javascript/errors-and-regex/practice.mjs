// Edit the three starters below, then run: node practice.mjs
// Each exercise reports independently; any failure sets a non-zero exit code.

// parse-batch-number
/** @param {unknown} text @returns {number} */
function parseBatchNumber(text) {
  return 0;
}

// repair-shared-validator
const labelPattern = /^[A-Z]{2}-[0-9]{2}$/g;
/** @param {unknown} text @returns {boolean} */
function isLabel(text) {
  return typeof text === "string" && labelPattern.test(text);
}

// preserve-cleanup-outcome
/** @param {() => unknown} action @param {() => void} cleanup @returns {unknown} */
function withCleanup(action, cleanup) {
  const value = action();
  cleanup();
  return value;
}

// Checks: keep these unchanged while repairing the starters.
const exercises = [
  {
    id: "parse-batch-number",
    run() {
      function assert(condition, message) {
        if (!condition) throw new Error(message);
      }
      function expectError(input, category) {
        let caught;
        try { parseBatchNumber(input); } catch (error) { caught = error; }
        assert(caught instanceof category, "Wrong error category for " + JSON.stringify(input));
      }
      function test_valid_boundaries() {
        assert(parseBatchNumber("B-01") === 1, "Accept the smallest value");
        assert(parseBatchNumber("B-99") === 99, "Accept the largest value");
        assert(parseBatchNumber("B-07") === 7, "Convert captured digits");
        assert(parseBatchNumber("B-07") === 7, "Repeated checks agree");
      }
      function test_rejects_extra_or_missing_text() {
        for (const input of ["", "B-7", "B-007", "XB-07", "B-07X", " B-07", "B-07\n", "B-00", "b-07", "B-٠٧"]) {
          expectError(input, RangeError);
        }
      }
      function test_type_contract() {
        for (const input of [null, undefined, 7, {}, ["B-07"]]) {
          expectError(input, TypeError);
        }
      }
      test_valid_boundaries();
      test_rejects_extra_or_missing_text();
      test_type_contract();
    },
  },
  {
    id: "repair-shared-validator",
    run() {
      function assert(condition, message) {
        if (!condition) throw new Error(message);
      }
      function test_repeated_and_interleaved_calls() {
        for (const text of ["AB-12", "AB-12", "CD-34", "EF-56"]) {
          assert(isLabel(text), "Valid label rejected: " + text);
        }
        assert(!isLabel("bad"), "Reject malformed input");
        assert(isLabel("AB-12"), "A failed check must not affect the next input");
        assert(isLabel("AB-12"), "Success must not affect the next input either");
      }
      function test_whole_input_and_type() {
        for (const text of ["xAB-12", "AB-12x", "AB-12\n", "ab-12", "A-12", "AB-123", null, 12]) {
          assert(!isLabel(text), "Unexpectedly accepted " + JSON.stringify(text));
        }
      }
      test_repeated_and_interleaved_calls();
      test_whole_input_and_type();
    },
  },
  {
    id: "preserve-cleanup-outcome",
    run() {
      function assert(condition, message) {
        if (!condition) throw new Error(message);
      }
      function test_success_identity_and_order() {
        const events = [];
        const value = { ticket: 42 };
        const result = withCleanup(
          () => { events.push("action"); return value; },
          () => { events.push("cleanup"); }
        );
        assert(result === value, "Preserve returned object identity");
        assert(events.join(",") === "action,cleanup", "Call each callback once in order");
      }
      function test_error_identity_and_cleanup() {
        const events = [];
        const problem = new Error("Cannot read ticket");
        let caught;
        try {
          withCleanup(
            () => { events.push("action"); throw problem; },
            () => { events.push("cleanup"); }
          );
        } catch (error) { caught = error; }
        assert(caught === problem, "Preserve the same error object");
        assert(events.join(",") === "action,cleanup", "Cleanup must run after failure");
      }
      function test_non_error_throw_is_preserved() {
        let cleaned = 0;
        let caught = "not caught";
        try {
          withCleanup(() => { throw null; }, () => { cleaned += 1; });
        } catch (error) { caught = error; }
        assert(caught === null && cleaned === 1, "Preserve any thrown value and clean up once");
      }
      test_success_identity_and_order();
      test_error_identity_and_cleanup();
      test_non_error_throw_is_preserved();
    },
  },
];

let failures = 0;
for (const exercise of exercises) {
  try {
    exercise.run();
    console.log(`PASS ${exercise.id}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL ${exercise.id}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
process.exitCode = failures === 0 ? 0 : 1;
