from pydantic import BaseModel, ConfigDict, Field, ValidationError


class Shipment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    quantity: int = Field(gt=0)
    destination: str = Field(min_length=1)


def ingest(raw: bytes) -> Shipment:
    return Shipment.model_validate_json(raw)


def main() -> None:
    shipment = ingest(b'{"quantity":"3","destination":"west"}')
    print(shipment.model_dump())
    invalid_inputs = (
        b'{"quantity":0,"destination":"west"}',
        b'{"quantity":3,"destination":""}',
        b'{"quantity":3,"destination":"west","priority":true}',
    )
    for raw in invalid_inputs:
        try:
            ingest(raw)
        except ValidationError as error:
            first = error.errors()[0]
            print(first["loc"], first["type"])


if __name__ == "__main__":
    main()
