// Run with mongosh 2.x against a disposable MongoDB 8.0 deployment.
const lab = db.getSiblingDB("sea_schema_validation_lab");
const name = "nested_" + new ObjectId().toHexString();
const schema = {
  bsonType: "object",
  required: ["status", "lines"],
  additionalProperties: false,
  properties: {
    _id: {},
    status: { enum: ["draft", "placed"] },
    note: { bsonType: ["string", "null"] },
    lines: {
      bsonType: "array", minItems: 1,
      items: {
        bsonType: "object",
        required: ["sku", "qty"],
        additionalProperties: false,
        properties: {
          sku: { bsonType: "string", minLength: 1 },
          qty: { bsonType: "int", minimum: 1 }
        }
      }
    }
  }
};
lab.createCollection(name, {
  validator: { $jsonSchema: schema },
  validationLevel: "strict", validationAction: "error"
});
const c = lab.getCollection(name);
try {
  c.insertOne({ _id: "o1", status: "draft", note: null,
    lines: [{ sku: "PEN", qty: Int32(2) }] });
  print("nested order: accepted");
  c.insertOne({ status: "placed", lines: [{ sku: "PEN", qty: Int32(1) }] });
  print("missing note and generated _id: accepted");
  c.insertOne({ status: "draft", note: "Gift",
    lines: [{ sku: "PEN", qty: Int32(1) }] });
  print("string note: accepted");
  for (const [label, document] of [
    ["missing lines", { status: "draft" }],
    ["empty array", { status: "draft", lines: [] }],
    ["wrong array type", { status: "draft", lines: "PEN" }],
    ["wrong item type", { status: "draft", lines: ["PEN"] }],
    ["missing nested qty", { status: "draft", lines: [{ sku: "PEN" }] }],
    ["zero quantity", { status: "draft", lines: [{ sku: "PEN", qty: Int32(0) }] }],
    ["empty product code", { status: "draft", lines: [{ sku: "", qty: Int32(1) }] }],
    ["unknown status", { status: "lost", lines: [{ sku: "PEN", qty: Int32(1) }] }],
    ["numeric note", { status: "draft", note: Int32(1), lines: [{ sku: "PEN", qty: Int32(1) }] }],
    ["extra field", { status: "draft", lines: [{ sku: "PEN", qty: Int32(1) }], typo: true }],
    ["extra nested field", { status: "draft", lines: [{ sku: "PEN", qty: Int32(1), typo: true }] }]
  ]) {
    let rejected = false;
    try { c.insertOne(document); }
    catch (error) {
      if (error.code !== 121) throw error;
      rejected = true;
    }
    if (!rejected) throw new Error(label + ": unexpectedly accepted");
    print(label + ": rejected (121)");
  }
  if (c.countDocuments({}) !== 3) throw new Error("Unexpected stored documents");
} finally {
  c.drop();
}
