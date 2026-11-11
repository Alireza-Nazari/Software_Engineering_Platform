from pydantic import BaseModel, Field, ValidationError


class Shipment(BaseModel):
    quantity: int = Field(gt=0)


data = {"quantity": "broken"}
unchecked = Shipment.model_construct(quantity=data["quantity"])  # BUG: skips checks.
print(type(unchecked.quantity).__name__, unchecked.quantity)
try:
    Shipment.model_validate(data)
except ValidationError as error:
    print(error.errors()[0]["type"])
