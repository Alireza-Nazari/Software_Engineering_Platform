import sqlite3
from dataclasses import dataclass

@dataclass(frozen=True)
class Context:
    principal: str
    tenant: str

grants = {("ana", "acorn"): {"read", "pay"}}

def authorize(principal: str, tenant: str, action: str) -> Context:
    if action not in grants.get((principal, tenant), set()):
        raise PermissionError("action denied")
    return Context(principal, tenant)

db = sqlite3.connect(":memory:")
db.execute("""CREATE TABLE invoices (
    tenant_id TEXT NOT NULL,
    invoice_id INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    paid INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (tenant_id, invoice_id)
)""")
db.executemany("INSERT INTO invoices VALUES (?, ?, ?, ?)", [
    ("acorn", 7, 120, 0), ("birch", 7, 900, 0), ("birch", 8, 500, 0)
])

def read_invoice(ctx: Context, invoice_id: int) -> int | None:
    authorize(ctx.principal, ctx.tenant, "read")
    row = db.execute(
        "SELECT amount FROM invoices WHERE tenant_id = ? AND invoice_id = ?",
        (ctx.tenant, invoice_id),
    ).fetchone()
    return None if row is None else int(row[0])

def pay_invoice(ctx: Context, invoice_id: int) -> bool:
    authorize(ctx.principal, ctx.tenant, "pay")
    with db:
        changed = db.execute(
            "UPDATE invoices SET paid = 1 WHERE tenant_id = ? AND invoice_id = ?",
            (ctx.tenant, invoice_id),
        ).rowcount
    return changed == 1

ctx = authorize("ana", "acorn", "read")
print("amount:", read_invoice(ctx, 7))
print("foreign-only:", read_invoice(ctx, 8))
print("pay foreign-only:", pay_invoice(ctx, 8))
print("pay own:", pay_invoice(ctx, 7))
# Inspection of all rows is a test fixture privilege, not an API operation.
print(db.execute("SELECT tenant_id, invoice_id, paid FROM invoices "
                 "ORDER BY tenant_id, invoice_id").fetchall())
db.close()
