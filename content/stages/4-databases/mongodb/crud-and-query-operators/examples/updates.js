const c = db.getSiblingDB("sea_crud_lesson").getCollection("updates_" + new ObjectId().toHexString());
try {
  c.insertMany([
    { _id: "p1", active: true, details: { color: "blue", size: "small" }, tags: ["paper"] },
    { _id: "p2", active: true, details: { color: "blue", size: "large" }, tags: [] }
  ]);
  c.updateOne({ _id: "p1" }, { $set: { details: { color: "red" } } });
  c.updateOne({ _id: "p2" }, { $set: { "details.color": "red" } });
  print(JSON.stringify(c.find({}, { _id: 1, details: 1 }).sort({ _id: 1 }).toArray()));
  c.updateOne({ _id: "p1" }, { $push: { tags: "paper" } });
  c.updateOne({ _id: "p1" }, { $addToSet: { tags: "paper" } });
  print(JSON.stringify(c.findOne({ _id: "p1" }).tags));
  c.updateOne({ _id: "p1" }, { $pull: { tags: "paper" }, $unset: { details: "" } });
  print(JSON.stringify(c.findOne({ _id: "p1" }, { _id: 1, tags: 1, details: 1 })));
  const many = c.updateMany({ active: true }, { $set: { active: false } });
  print(JSON.stringify({ matched: many.matchedCount, modified: many.modifiedCount }));
  const up = c.updateOne({ _id: "p3" }, { $set: { active: true }, $setOnInsert: { stock: 0 } }, { upsert: true });
  print(JSON.stringify({ matched: up.matchedCount, modified: up.modifiedCount, upserted: up.upsertedCount }));
  print(JSON.stringify(c.findOne({ _id: "p3" })));
  c.updateOne({ _id: "p3" }, { $set: { stock: 4 } });
  c.updateOne({ _id: "p3" }, { $set: { active: true }, $setOnInsert: { stock: 0 } }, { upsert: true });
  print(JSON.stringify({ stockAfterSecondUpsert: c.findOne({ _id: "p3" }).stock }));
  c.replaceOne({ _id: "p3" }, { name: "Replacement" });
  print(JSON.stringify(c.findOne({ _id: "p3" })));
  print(JSON.stringify({ deleted: c.deleteMany({ active: false }).deletedCount }));
} finally {
  c.drop();
}
