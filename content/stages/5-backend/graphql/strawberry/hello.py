import strawberry


@strawberry.type
class Query:
    @strawberry.field
    def greeting(self, name: str = "reader") -> str:
        return f"Hello, {name}!"


schema = strawberry.Schema(query=Query)

if __name__ == "__main__":
    result = schema.execute_sync('{ greeting(name: "Mina") }')
    print(result.data)
    print(result.errors)
