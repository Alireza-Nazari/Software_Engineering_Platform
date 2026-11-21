from fastapi.testclient import TestClient
from test_validation import Batch, app, create_batch

result = create_batch(Batch(count=1))
assert result == {"accepted": 1}
print("direct call:", result)

with TestClient(app) as client:
    wrong_field = client.post("/batches", json={"quantity": 1})
    assert wrong_field.status_code == 422
    print("wrong field:", wrong_field.status_code)
    wrong_path = client.post("/batch", json={"count": 1})
    assert wrong_path.status_code == 404
    print("wrong path:", wrong_path.status_code)
    correct = client.post("/batches", json={"count": 1})
    assert correct.status_code == 201
    assert correct.json() == result
    print("HTTP contract:", correct.status_code, correct.json())
