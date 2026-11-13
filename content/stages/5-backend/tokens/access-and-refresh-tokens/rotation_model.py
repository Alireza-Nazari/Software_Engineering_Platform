from dataclasses import dataclass, field

@dataclass
class Family:
    client_id: str
    deadline: int
    current: str = "r0"
    consumed: set[str] = field(default_factory=set)
    revoked: bool = False
    generation: int = 0

    def refresh(self, token: str, client_id: str, now: int) -> tuple[str, str]:
        if token != self.current and token not in self.consumed:
            raise ValueError("unknown token")
        if client_id != self.client_id:
            raise ValueError("wrong client")
        if self.revoked:
            raise ValueError("family revoked")
        if now >= self.deadline:
            raise ValueError("family expired")
        if token in self.consumed:
            self.revoked = True
            raise ValueError("reuse detected; family revoked")
        self.consumed.add(token)
        self.generation += 1
        self.current = f"r{self.generation}"
        return f"a{self.generation}", self.current

family = Family(client_id="shop", deadline=1000)
print("Renew:", family.refresh("r0", "shop", 100))
print("Consumed:", sorted(family.consumed))
try:
    family.refresh("garbage", "other-shop", 110)
except ValueError as error:
    print("Wrong client with garbage:", error)
for presented in ("unknown", "r0", "r1"):
    try:
        family.refresh(presented, "shop", 110)
    except ValueError as error:
        print(presented + ":", error)
print("Deadline:", family.deadline)
