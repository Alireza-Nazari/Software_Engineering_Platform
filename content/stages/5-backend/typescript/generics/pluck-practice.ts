// Pull one property out of every object
// Edit the implementation; leave the tests below unchanged.

function pluckAll<T, K extends keyof T>(items: T[], key: K): T[K][] {
  throw new Error("Implement pluckAll");
}

// Automatic tests
type Row = { id: number; name: string; active: boolean };
const rows: Row[] = [
  { id: 1, name: "Mina", active: true },
  { id: 2, name: "Ivo", active: false },
  { id: 3, name: "", active: false },
];
function test_names(): void {
  const names: string[] = pluckAll(rows, "name");
  if (names.join("|") !== "Mina|Ivo|") throw new Error("Names should keep their order");
}
function test_ids(): void {
  const ids: number[] = pluckAll(rows, "id");
  if (ids.length !== 3 || ids[2] !== 3) throw new Error("Ids should be [1, 2, 3]");
}
function test_falsy_values_survive(): void {
  const flags: boolean[] = pluckAll(rows, "active");
  if (flags.join(",") !== "true,false,false") throw new Error("False values must be kept");
}
function test_empty_input(): void {
  if (pluckAll([] as Row[], "id").length !== 0) throw new Error("Empty input gives empty output");
}
function test_input_not_changed(): void {
  pluckAll(rows, "name");
  if (rows.length !== 3 || rows[0].name !== "Mina") throw new Error("Do not modify the input");
}
test_names();
test_ids();
test_falsy_values_survive();
test_empty_input();
test_input_not_changed();
console.log("pluck tests passed");
