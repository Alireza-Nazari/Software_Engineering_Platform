// Run with mongosh 2.x against a disposable MongoDB 8.0 deployment.
const lab = db.getSiblingDB("sea_schema_validation_lab");
const name = "intro_" + new ObjectId().toHexString();
lab.createCollection(name, {
  validator: { $jsonSchema: {
    required: ["qty"],
    properties: { qty: { bsonType: "int", minimum: 0 } }
  } },
  validationLevel: "strict", validationAction: "error"
});
const c = lab.getCollection(name);
try {
  c.insertOne({ qty: Int32(2) });
  print("integer: accepted");
  try {
    c.insertOne({ qty: "2" });
    throw new Error("String unexpectedly accepted");
  } catch (error) {
    if (error.code !== 121) throw error;
    print("string: rejected (121)");
  }
  if (c.countDocuments({}) !== 1) throw new Error("Expected one stored document");
} finally {
  c.drop();
}
