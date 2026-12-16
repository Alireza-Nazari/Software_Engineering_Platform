const c = db.getSiblingDB("sea_crud_lesson").getCollection("plan_" + new ObjectId().toHexString());
try {
  c.insertMany([
    { _id: "p1", name: "Pen", price: 5 },
    { _id: "p2", name: "Notebook", price: 15 },
    { _id: "p3", name: "Folder", price: 25 }
  ]);
  const report = c.find({ price: { $gte: 10 } }, { _id: 0, name: 1 }).explain("executionStats");
  const plan = report.queryPlanner.winningPlan;
  print(JSON.stringify(plan.queryPlan || plan));
  const stats = report.executionStats;
  print(JSON.stringify({ returned: stats.nReturned, documentsExamined: stats.totalDocsExamined, keysExamined: stats.totalKeysExamined }));
} finally {
  c.drop();
}
