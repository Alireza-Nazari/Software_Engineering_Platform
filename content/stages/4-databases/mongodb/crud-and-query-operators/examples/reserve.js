const c = db.getSiblingDB("sea_crud_lesson").getCollection("reserve_" + new ObjectId().toHexString());
try {
  c.insertOne({ _id: "p1", stock: 1 });
  const readByA = c.findOne({ _id: "p1" }).stock;
  const readByB = c.findOne({ _id: "p1" }).stock;
  const a = c.updateOne({ _id: "p1" }, { $set: { stock: readByA - 1 } });
  const b = c.updateOne({ _id: "p1" }, { $set: { stock: readByB - 1 } });
  print("stale " + JSON.stringify({ accepted: a.matchedCount + b.matchedCount, stock: c.findOne({ _id: "p1" }).stock }));
  c.updateOne({ _id: "p1" }, { $set: { stock: 1 } }); // Reset before testing the guard.
  function reserve() {
    return c.updateOne({ _id: "p1", stock: { $gte: 1 } }, { $inc: { stock: -1 } }).matchedCount;
  }
  print("guarded " + JSON.stringify({ first: reserve(), second: reserve(), stock: c.findOne({ _id: "p1" }).stock }));
} finally {
  c.drop();
}
