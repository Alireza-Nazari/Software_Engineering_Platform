// Export exercise 3's order_schema() to order-schema.json before running this file.
const schema = JSON.parse(require("fs").readFileSync("order-schema.json", "utf8"));
const lab = db.getSiblingDB("sea_schema_validation_lab");
const name = "exercise_" + new ObjectId().toHexString();
lab.createCollection(name, {
  validator: { $jsonSchema: schema },
  validationLevel: "strict", validationAction: "error"
});
const c = lab.getCollection(name);
try {
  c.insertOne({ sku: "PEN", qty: Int32(1) });
  c.insertOne({ _id: "order-2", sku: "BOOK", qty: Int32(2) });
  print("valid orders: 2 accepted");
  for (const [label, document] of [
    ["missing sku", { qty: Int32(1) }],
    ["missing qty", { sku: "PEN" }],
    ["empty sku", { sku: "", qty: Int32(1) }],
    ["null sku", { sku: null, qty: Int32(1) }],
    ["string qty", { sku: "PEN", qty: "1" }],
    ["double qty", { sku: "PEN", qty: Double(1) }],
    ["null qty", { sku: "PEN", qty: null }],
    ["zero qty", { sku: "PEN", qty: Int32(0) }],
    ["extra field", { sku: "PEN", qty: Int32(1), qyt: Int32(1) }]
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
  if (c.countDocuments({}) !== 2) throw new Error("Rejected writes changed stored data");
} finally {
  c.drop();
}
