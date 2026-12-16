const c = db.getSiblingDB("sea_crud_lesson").getCollection("intuition_" + new ObjectId().toHexString());
try {
  c.insertOne({ _id: "pen", stock: 3 });
  c.updateOne({ _id: "pen", stock: { $gte: 1 } }, { $inc: { stock: -1 } });
  print(c.findOne({ _id: "pen" }).stock);
} finally {
  c.drop();
}
