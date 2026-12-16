// Run with mongosh 2.x against a disposable MongoDB 8.0 deployment.
const lab = db.getSiblingDB("sea_schema_validation_lab");
const name = "minimal_" + new ObjectId().toHexString();
const schema = {
  bsonType: "object",
  required: ["sku", "qty"],
  properties: {
    sku: { bsonType: "string", minLength: 1 },
    qty: { bsonType: "int", minimum: 0 }
  }
};
lab.createCollection(name, {
  validator: { $jsonSchema: schema },
  validationLevel: "strict",
  validationAction: "error"
});
const c = lab.getCollection(name);
function reject(label, operation) {
  try {
    operation();
  } catch (error) {
    if (error.code !== 121) throw error;
    print(label + ": rejected (121)");
    return error;
  }
  throw new Error(label + ": unexpectedly accepted");
}
try {
  c.insertOne({ _id: "ok", sku: "PEN", qty: Int32(2) });
  print("valid insert: accepted");
  c.insertOne({ _id: "zero", sku: "PEN", qty: Int32(0) });
  print("zero boundary: accepted");
  reject("string", () => c.insertOne({ sku: "PEN", qty: "2" }));
  reject("double", () => c.insertOne({ sku: "PEN", qty: Double(2) }));
  reject("long", () => c.insertOne({ sku: "PEN", qty: Long("2") }));
  const missing = reject("missing", () => c.insertOne({ sku: "PEN" }));
  const rule = missing.errInfo.details.schemaRulesNotSatisfied.find(
    rule => rule.operatorName === "required"
  );
  if (!rule || !rule.missingProperties.includes("qty")) {
    throw new Error("Expected a required-field diagnostic for qty");
  }
  print("missing rule: " + rule.operatorName + " -> " + rule.missingProperties.join(", "));
  const typed = reject("diagnostic string", () => c.insertOne({ sku: "PEN", qty: "2" }));
  const propertyRule = typed.errInfo.details.schemaRulesNotSatisfied.find(
    rule => rule.operatorName === "properties"
  );
  const qtyRule = propertyRule.propertiesNotSatisfied.find(
    property => property.propertyName === "qty"
  ).details.find(rule => rule.operatorName === "bsonType");
  print("qty diagnostic: " + qtyRule.operatorName + " / " + qtyRule.consideredType);
  reject("null", () => c.insertOne({ sku: "PEN", qty: null }));
  reject("negative", () => c.insertOne({ sku: "PEN", qty: Int32(-1) }));
  reject("unset", () => c.updateOne({ _id: "ok" }, { $unset: { qty: "" } }));
  const qty = c.findOne({ _id: "ok" }).qty;
  if (Number(qty) !== 2 || c.countDocuments({}) !== 2) {
    throw new Error("Rejected writes changed stored data");
  }
  print("stored qty: " + qty);
} finally {
  c.drop();
}
