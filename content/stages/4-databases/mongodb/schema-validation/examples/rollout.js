// Run with mongosh 2.x against a disposable MongoDB 8.0 deployment.
const lab = db.getSiblingDB("sea_schema_validation_lab");
const name = "rollout_" + new ObjectId().toHexString();
lab.createCollection(name);
const c = lab.getCollection(name);
const validator = { $jsonSchema: {
  bsonType: "object", required: ["qty"],
  properties: { qty: { bsonType: "int", minimum: 0 } }
} };
function change(level, action) {
  const result = lab.runCommand({ collMod: name, validator,
    validationLevel: level, validationAction: action });
  if (result.ok !== 1) throw new Error(JSON.stringify(result));
}
function countInvalid(expected) {
  const count = c.countDocuments({ $nor: [validator] });
  if (count !== expected) throw new Error("Unexpected invalid count: " + count);
  print("invalid documents: " + count);
}
function reject(label, operation) {
  try { operation(); }
  catch (error) {
    if (error.code !== 121) throw error;
    print(label + ": rejected (121)");
    return;
  }
  throw new Error(label + ": unexpectedly accepted");
}
function update(filter, fields) {
  const result = c.updateOne(filter, { $set: fields });
  if (result.matchedCount !== 1 || result.modifiedCount !== 1) {
    throw new Error("Expected to change exactly one document");
  }
}
try {
  c.insertOne({ _id: "legacy", qty: "2" });
  c.insertOne({ _id: "valid", qty: Int32(1) });
  change("strict", "error");
  const unchanged = c.updateOne({ _id: "legacy" }, { $set: { qty: "2" } });
  if (unchanged.matchedCount !== 1 || unchanged.modifiedCount !== 0) {
    throw new Error("Expected an unchanged update");
  }
  print("unchanged legacy update: modified " + unchanged.modifiedCount);
  reject("strict unrelated update", () =>
    c.updateOne({ _id: "legacy" }, { $set: { reviewed: true } }));
  change("strict", "warn");
  c.insertOne({ _id: "new", qty: "3" });
  print("strict/warn invalid insert: stored");
  countInvalid(2);
  change("moderate", "error");
  update({ _id: "legacy" }, { reviewed: true });
  print("moderate legacy update: accepted");
  reject("moderate invalid insert", () => c.insertOne({ qty: "4" }));
  reject("moderate valid-to-invalid update", () =>
    c.updateOne({ _id: "valid" }, { $set: { qty: "bad" } }));
  countInvalid(2); // The legacy document was already invalid, so this update is exempt.
  update({ _id: "legacy", qty: "2" }, { qty: Int32(2) });
  update({ _id: "new", qty: "3" }, { qty: Int32(3) });
  countInvalid(0);
  reject("moderate repaired-to-invalid update", () =>
    c.updateOne({ _id: "legacy" }, { $set: { qty: "bad" } }));
  change("strict", "error");
  const options = lab.getCollectionInfos({ name })[0].options;
  print("stored rule: " + JSON.stringify(options.validator));
  print("policy: " + options.validationLevel + "/" + options.validationAction);
  reject("regression", () =>
    c.updateOne({ _id: "legacy" }, { $set: { qty: "bad" } }));
  countInvalid(0);
  if (c.countDocuments({}) !== 3) throw new Error("Unexpected stored documents");
} finally {
  c.drop();
}
