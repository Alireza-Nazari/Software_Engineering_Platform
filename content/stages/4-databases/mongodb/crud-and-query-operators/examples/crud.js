const c = db.getSiblingDB("sea_crud_lesson").getCollection("crud_" + new ObjectId().toHexString());
try {
  c.insertOne({ _id: "p1", name: "Pen", stock: 3, active: true });
  c.insertMany([
    { _id: "p2", name: "Notebook", stock: 0, active: true },
    { _id: "p3", name: "Folder", stock: 8, active: false }
  ]);
  print(JSON.stringify(c.find({ active: true }, { _id: 0, name: 1, stock: 1 })
    .sort({ stock: -1, _id: 1 }).limit(2).toArray()));
  const first = c.updateOne({ _id: "p1" }, { $set: { active: false }, $inc: { stock: 2 } });
  const again = c.updateOne({ _id: "p1" }, { $set: { active: false } });
  print(JSON.stringify([first.matchedCount, first.modifiedCount, again.matchedCount, again.modifiedCount]));
  const removed = c.deleteOne({ _id: "p2", stock: 0 });
  print(JSON.stringify({ deleted: removed.deletedCount, remaining: c.countDocuments({}) }));
} finally {
  c.drop();
}
