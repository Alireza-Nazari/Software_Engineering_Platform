const c = db.getSiblingDB("sea_crud_lesson").getCollection("queries_" + new ObjectId().toHexString());
try {
  c.insertMany([
    { _id: "p1", price: 5, active: true, tags: ["sale", "paper"], note: null,
      bins: [{ site: "east", qty: 0 }, { site: "west", qty: 9 }] },
    { _id: "p2", price: 15, active: true, tags: ["paper"],
      bins: [{ site: "east", qty: 7 }] },
    { _id: "p3", price: 25, active: false, tags: ["sale"], note: "check",
      bins: [{ site: "west", qty: 8 }] }
  ]);
  function ids(filter) {
    return c.find(filter, { _id: 1 }).sort({ _id: 1 }).toArray().map(doc => doc._id);
  }
  const overwritten = { price: { $gte: 10 } };
  overwritten.price = { $lt: 20 }; // Replaces the lower-bound object before sending the request.
  print("lost-bound " + JSON.stringify(ids(overwritten)));
  print("both-bounds " + JSON.stringify(ids({ price: { $gte: 10, $lt: 20 } })));
  print("explicit-and " + JSON.stringify(ids({ $and: [{ price: { $gte: 10 } }, { price: { $lt: 20 } }] })));
  print("range " + JSON.stringify(ids({ active: true, price: { $gte: 5, $lt: 20 } })));
  print("either " + JSON.stringify(ids({ $or: [{ price: { $lt: 10 } }, { active: false }] })));
  print("tags " + JSON.stringify(ids({ tags: { $all: ["sale", "paper"] } })));
  print("any-tag " + JSON.stringify(ids({ tags: { $in: ["sale", "paper"] } })));
  print("two-tags " + JSON.stringify(ids({ tags: { $size: 2 } })));
  print("reversed-array " + JSON.stringify(ids({ tags: ["paper", "sale"] })));
  print("loose " + JSON.stringify(ids({ "bins.site": "east", "bins.qty": { $gte: 5 } })));
  print("same " + JSON.stringify(ids({ bins: { $elemMatch: { site: "east", qty: { $gte: 5 } } } })));
  print("null-or-missing " + JSON.stringify(ids({ note: null })));
  print("missing " + JSON.stringify(ids({ note: { $exists: false } })));
  print("explicit-null " + JSON.stringify(ids({ note: { $eq: null, $exists: true } })));
  print("present-value " + JSON.stringify(ids({ note: { $ne: null } })));
} finally {
  c.drop();
}
