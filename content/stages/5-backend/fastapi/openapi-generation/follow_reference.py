document = {
    "components": {"schemas": {"ProductInput": {"required": ["name"]}}}
}
reference = "#/components/schemas/ProductInput"
target = document["components"]["schemas"][reference.rsplit("/", 1)[1]]
print(target["required"])
