from typing import Annotated

from fastapi import FastAPI, HTTPException, Path
from pydantic import BaseModel, Field

app = FastAPI(title="Catalog API", version="1.2.0")

class ProductInput(BaseModel):
    name: str = Field(min_length=1, examples=["Notebook"])

class ProductPublic(BaseModel):
    id: int
    name: str

@app.post(
    "/products/preview",
    response_model=ProductPublic,
    status_code=200,
    tags=["products"],
    summary="Preview a product",
    description="Return a sample product without storing it.",
    operation_id="preview_product",
)
def preview_product(product: ProductInput) -> ProductPublic:
    return ProductPublic(id=1, name=product.name)

@app.get(
    "/products/{product_id}",
    response_model=ProductPublic,
    tags=["products"],
    operation_id="read_product",
    responses={404: {"description": "Product not found"}},
)
def read_product(product_id: Annotated[int, Path(ge=1)]) -> ProductPublic:
    if product_id != 1:
        raise HTTPException(status_code=404, detail="Product not found")
    return ProductPublic(id=1, name="Notebook")

if __name__ == "__main__":
    schema = app.openapi()
    operation = schema["paths"]["/products/preview"]["post"]
    body = operation["requestBody"]["content"]["application/json"]["schema"]
    reply = operation["responses"]["200"]["content"]["application/json"]["schema"]
    print(operation["operationId"], operation["tags"])
    print(body["$ref"])
    print(reply["$ref"])
    print(schema["components"]["schemas"]["ProductInput"]["required"])
