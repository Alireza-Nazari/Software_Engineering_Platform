// JavaScript practice, executed directly by Node.js 26.8.1.
// Edit the three starter functions. Keep the tests below each function unchanged.
// Each group prints PASS or FAIL. The shipped starters intentionally fail.
// Run from the repository root with:
// node content/stages/5-backend/javascript/destructuring-spread-templates/practice.ts

let failures = 0;

// normalize-options: Normalize a small options object
try {
  // EDIT STARTER
  /** @param {{copies?: number | null, label?: string | null}} options */
  function normalizeOptions(options = {}) {
    return options;
  }
  // END STARTER

  // TESTS: do not edit
  function test_defaults() {
    const omitted = normalizeOptions();
    assert(omitted.copies === 1 && omitted.label === "draft", "omitted defaults");
    const absent = normalizeOptions(undefined);
    assert(absent.copies === 1 && absent.label === "draft", "undefined argument");
    const explicit = normalizeOptions({ copies: undefined, label: undefined });
    assert(explicit.copies === 1 && explicit.label === "draft", "undefined fields");
  }
  function test_supplied_values() {
    const zero = normalizeOptions({ copies: 0, label: "" });
    assert(zero.copies === 0 && zero.label === "", "preserve zero and empty text");
    const empty = normalizeOptions({ copies: null, label: null });
    assert(empty.copies === null && empty.label === null, "preserve null");
  }
  function test_boundary() {
    const input = { copies: 4, label: "ready", internal: "secret" };
    const result = normalizeOptions(input);
    assert(result !== input, "new outer object");
    assert(Object.keys(result).sort().join(",") === "copies,label", "only allowed fields");
    result.copies = 9;
    assert(input.copies === 4 && input.internal === "secret", "input unchanged");
  }
  function assert(condition, message) {
    if (!condition) throw new Error(message);
  }
  test_defaults();
  test_supplied_values();
  test_boundary();
  console.log("PASS normalize-options");
} catch (error) {
  failures += 1;
  console.log("FAIL normalize-options: " + error.message);
}

// fix-profile-update: Stop changing the original profile
try {
  // EDIT STARTER
  /** @param {{profile: {city: string, [key: string]: unknown}, [key: string]: unknown}} user
   *  @param {string} city */
  function withCity(user, city) {
    const updated = { ...user };
    updated.profile.city = city;
    return updated;
  }
  // END STARTER

  // TESTS: do not edit
  function test_preserves_original() {
    const user = { id: 7, profile: { city: "Lima", zone: 2 }, tags: ["reader"] };
    const next = withCity(user, "Oslo");
    assert(next.profile.city === "Oslo", "requested city");
    assert(user.profile.city === "Lima", "original city unchanged");
    assert(next !== user && next.profile !== user.profile, "new objects on changed path");
    assert(next.id === 7 && next.profile.zone === 2, "preserve other fields");
    assert(next.tags === user.tags, "unchanged branch may stay shared");
  }
  function test_shared_input_and_empty_city() {
    const profile = { city: "Lima", zone: 2 };
    const first = { profile };
    const second = { profile };
    const next = withCity(first, "");
    assert(next.profile.city === "", "preserve supplied empty string");
    assert(second.profile.city === "Lima", "other alias unchanged");
    next.profile.zone = 3;
    assert(profile.zone === 2, "future profile edits are independent");
  }
  function assert(condition, message) {
    if (!condition) throw new Error(message);
  }
  test_preserves_original();
  test_shared_input_and_empty_city();
  console.log("PASS fix-profile-update");
} catch (error) {
  failures += 1;
  console.log("FAIL fix-profile-update: " + error.message);
}

// format-receipt: Format an exact receipt
try {
  // EDIT STARTER
  /** @param {{name: string, quantity: number, price: number}} order */
  function receipt(order) {
    return "To: ${order.name}\nTotal: ${order.quantity * order.price} credits";
  }
  // END STARTER

  // TESTS: do not edit
  function test_exact_text() {
    const order = { name: "Mina", quantity: 3, price: 4 };
    const before = JSON.stringify(order);
    assert(receipt(order) === "To: Mina\nTotal: 12 credits", "exact lines and multiplication");
    assert(JSON.stringify(order) === before, "input unchanged");
  }
  function test_zero_and_literal_input() {
    assert(receipt({ name: "", quantity: 0, price: 4 }) === "To: \nTotal: 0 credits", "zero and empty name");
    assert(receipt({ name: "${admin}", quantity: 1, price: 2 }) === "To: ${admin}\nTotal: 2 credits", "input text is not evaluated again");
  }
  function assert(condition, message) {
    if (!condition) throw new Error(message);
  }
  test_exact_text();
  test_zero_and_literal_input();
  console.log("PASS format-receipt");
} catch (error) {
  failures += 1;
  console.log("FAIL format-receipt: " + error.message);
}

if (failures > 0) process.exitCode = 1;
