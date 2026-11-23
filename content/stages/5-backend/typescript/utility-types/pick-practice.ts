// Copy selected fields into a new object
// Edit the implementation; leave the tests below unchanged.

function pick<T extends object, K extends keyof T>(source: T, keys: K[]): Pick<T, K> {
  throw new Error("Implement pick");
}

// Automatic tests
type Account = { id: number; name: string; email?: string; active: boolean };

function test_copies_listed_keys(): void {
  const account: Account = { id: 4, name: "Ana", email: "ana@example.com", active: true };
  const result = pick(account, ["id", "name"]);
  if (JSON.stringify(result) !== JSON.stringify({ id: 4, name: "Ana" })) {
    throw new Error("Copy exactly the listed keys");
  }
}
function test_returns_new_object(): void {
  const account: Account = { id: 1, name: "Ben", active: false };
  const result = pick(account, ["id", "active"]);
  if ((result as object) === account) throw new Error("Return a new object");
  if (result.active !== false) throw new Error("Keep false values");
}
function test_skips_absent_keys(): void {
  const account: Account = { id: 2, name: "Cy", active: true };
  const result = pick(account, ["name", "email"]);
  if ("email" in result) throw new Error("Do not add a key the source does not have");
  if (result.name !== "Cy") throw new Error("Copy the present key");
}
function test_keeps_explicit_undefined(): void {
  const account: Account = { id: 3, name: "Di", email: undefined, active: true };
  const result = pick(account, ["email"]);
  if (!("email" in result)) throw new Error("A key the source has stays, even when undefined");
}
function test_does_not_change_source(): void {
  const account: Account = { id: 5, name: "Eve", active: true };
  pick(account, ["id"]);
  if (Object.keys(account).length !== 3) throw new Error("Do not change the source");
}
function test_empty_key_list(): void {
  const account: Account = { id: 6, name: "Fay", active: true };
  if (Object.keys(pick(account, [])).length !== 0) throw new Error("No keys means an empty object");
}
test_copies_listed_keys();
test_returns_new_object();
test_skips_absent_keys();
test_keeps_explicit_undefined();
test_does_not_change_source();
test_empty_key_list();
console.log("pick tests passed");
