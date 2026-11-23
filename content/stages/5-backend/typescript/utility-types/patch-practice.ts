// Stop undefined from erasing required fields
// Repair the implementation; leave the tests below unchanged.

type Profile = { id: number; name: string; bio: string; age: number };
type ProfilePatch = Partial<Omit<Profile, "id">>;

function applyPatch(profile: Profile, patch: ProfilePatch): Profile {
  return { ...profile, ...patch };
}

// Automatic tests
const base: Profile = { id: 1, name: "Ana", bio: "Writes code", age: 30 };

function test_changes_listed_fields(): void {
  const result = applyPatch(base, { name: "Ana B.", age: 31 });
  if (result.name !== "Ana B." || result.age !== 31 || result.bio !== "Writes code") {
    throw new Error("Apply the supplied fields and keep the rest");
  }
}
function test_empty_patch(): void {
  if (JSON.stringify(applyPatch(base, {})) !== JSON.stringify(base)) {
    throw new Error("An empty patch changes nothing");
  }
}
function test_undefined_keeps_old_value(): void {
  const result = applyPatch(base, { name: undefined, bio: "New bio" });
  if (result.name !== "Ana") throw new Error("An undefined field must keep the old value");
  if (result.bio !== "New bio") throw new Error("Other fields still apply");
}
function test_falsy_values_apply(): void {
  const result = applyPatch(base, { age: 0, bio: "" });
  if (result.age !== 0 || result.bio !== "") throw new Error("Zero and empty text are real values");
}
function test_does_not_change_inputs(): void {
  const profile: Profile = { ...base };
  const patch: ProfilePatch = { name: "Zed" };
  applyPatch(profile, patch);
  if (profile.name !== "Ana" || Object.keys(patch).length !== 1) throw new Error("Do not change the inputs");
}
function test_id_cannot_change(): void {
  const sneaky = { id: 99, name: "Mal" } as ProfilePatch;
  if (applyPatch(base, sneaky).id !== 1) throw new Error("The id must never change");
}
test_changes_listed_fields();
test_empty_patch();
test_undefined_keeps_old_value();
test_falsy_values_apply();
test_does_not_change_inputs();
test_id_cannot_change();
console.log("patch tests passed");
