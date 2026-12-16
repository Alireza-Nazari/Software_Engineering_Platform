from fixtures import customer_lookup, sample_database, show

with sample_database() as db:
    pipeline = [
        {"$match": {"status": "paid"}},
        customer_lookup(),
        {"$unwind": {"path": "$customer", "preserveNullAndEmptyArrays": True}},
    ]
    plan = db.command({
        "explain": {"aggregate": "orders", "pipeline": pipeline, "cursor": {}},
        "verbosity": "executionStats",
    })
    # Show the useful counters from this MongoDB 8.0 plan layout.
    source = plan["stages"][0]["$cursor"]
    join = plan["stages"][1]
    show({
        "serverVersion": plan["serverInfo"]["version"],
        "orders": {
            "stage": source["queryPlanner"]["winningPlan"]["stage"],
            "returned": source["executionStats"]["nReturned"],
            "documentsExamined": source["executionStats"]["totalDocsExamined"],
        },
        "customerLookup": {
            "indexesUsed": join["indexesUsed"],
            "returned": join["nReturned"],
            "documentsExamined": join["totalDocsExamined"],
            "keysExamined": join["totalKeysExamined"],
            "unwinding": join["$lookup"]["unwinding"],
        },
    })
