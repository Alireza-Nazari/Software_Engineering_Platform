from fastapi.testclient import TestClient

from catalog import app

schema = app.openapi()
preview = schema["paths"]["/products/preview"]["post"]
assert preview["operationId"] == "preview_product"
assert "200" in preview["responses"]
assert "422" in preview["responses"]
assert preview["requestBody"]["required"] is True
body = preview["requestBody"]["content"]["application/json"]["schema"]
assert body["$ref"] == "#/components/schemas/ProductInput"
reply = preview["responses"]["200"]["content"]["application/json"]["schema"]
assert reply["$ref"] == "#/components/schemas/ProductPublic"
assert "name" in schema["components"]["schemas"]["ProductInput"]["required"]
assert schema["components"]["schemas"]["ProductInput"]["properties"]["name"]["minLength"] == 1
read = schema["paths"]["/products/{product_id}"]["get"]
assert "404" in read["responses"]
parameter = read["parameters"][0]
assert (parameter["name"], parameter["in"], parameter["required"]) == ("product_id", "path", True)
assert parameter["schema"]["minimum"] == 1

with TestClient(app) as client:
    assert client.get("/openapi.json").json() == schema
    accepted = client.post("/products/preview", json={"name": "Notebook"})
    assert accepted.status_code == 200
    assert accepted.json() == {"id": 1, "name": "Notebook"}
    assert client.post("/products/preview", json={}).status_code == 422
    assert client.post("/products/preview", json={"name": ""}).status_code == 422
    found = client.get("/products/1")
    assert found.status_code == 200
    assert found.json() == {"id": 1, "name": "Notebook"}
    missing = client.get("/products/2")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Product not found"}
    assert client.get("/products/0").status_code == 422

print("Schema promises and request behavior agree")
