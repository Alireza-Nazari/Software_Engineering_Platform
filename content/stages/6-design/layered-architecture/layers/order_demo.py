import sqlite3
from collections.abc import Callable
from dataclasses import dataclass

# Domain: values and business rules.
class QuantityError(ValueError):
    pass

@dataclass(frozen=True)
class Order:
    quantity: int
    total_cents: int

def total_cents(quantity: int) -> int:
    if not 1 <= quantity <= 10:
        raise QuantityError("quantity must be between 1 and 10")
    return quantity * 250

# Application: complete the use case through a supplied collaborator.
class OrderStorageError(RuntimeError):
    pass

class PlaceOrder:
    def __init__(self, save: Callable[[Order], None]) -> None:
        self.save = save

    def execute(self, quantity: int) -> Order:
        order = Order(quantity, total_cents(quantity))
        self.save(order)
        return order

# Infrastructure: implement the save contract with SQLite.
class SqliteOrders:
    def __init__(self, connection: sqlite3.Connection) -> None:
        self.connection = connection

    def save(self, order: Order) -> None:
        try:
            with self.connection:
                self.connection.execute(
                    "INSERT INTO orders(quantity, total_cents) VALUES (?, ?)",
                    (order.quantity, order.total_cents),
                )
        except sqlite3.Error as error:
            raise OrderStorageError("order storage failed") from error

# Presentation: parse this caller's input and format its result.
def post_order(form: dict[str, str], service: PlaceOrder) -> tuple[int, str]:
    try:
        quantity = int(form["quantity"])
    except (KeyError, ValueError):
        return 400, "quantity must be an integer"
    try:
        order = service.execute(quantity)
    except QuantityError as error:
        return 422, str(error)
    except OrderStorageError:
        return 500, "order could not be saved"
    return 201, f"total_cents={order.total_cents}"

def batch_order(quantity: int, service: PlaceOrder) -> str:
    order = service.execute(quantity)
    return f"batch total_cents={order.total_cents}"

# Startup wiring: choose concrete collaborators once.
def main() -> None:
    connection = sqlite3.connect(":memory:", autocommit=False)
    try:
        connection.execute(
            "CREATE TABLE orders ("
            "quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10), "
            "total_cents INTEGER NOT NULL CHECK(total_cents >= 0))"
        )
        connection.commit()
        store = SqliteOrders(connection)
        service = PlaceOrder(store.save)
        print(*post_order({"quantity": "2"}, service))
        print(batch_order(3, service))
        print(*post_order({"quantity": "11"}, service))
        print(*post_order({"quantity": "two"}, service))
        rows = connection.execute(
            "SELECT quantity, total_cents FROM orders ORDER BY rowid"
        ).fetchall()
        print("saved:", rows)
    finally:
        connection.close()

if __name__ == "__main__":
    main()
