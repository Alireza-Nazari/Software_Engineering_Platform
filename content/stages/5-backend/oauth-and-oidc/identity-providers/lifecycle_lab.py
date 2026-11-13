from dataclasses import dataclass

@dataclass
class Account:
    active: bool = True
    generation: int = 0

@dataclass(frozen=True)
class Session:
    account_id: str
    generation: int
    expires_at: int

def set_active(account: Account, active: bool) -> None:
    if account.active and not active:
        account.generation += 1
    account.active = active

def start_session(account_id: str, accounts: dict[str, Account], now: int) -> Session:
    account = accounts[account_id]
    if not account.active:
        raise PermissionError("account inactive")
    return Session(account_id, account.generation, now + 300)

def permits(session: Session, accounts: dict[str, Account], now: int) -> bool:
    account = accounts.get(session.account_id)
    return (
        account is not None
        and account.active
        and session.generation == account.generation
        and now < session.expires_at
    )

def main() -> None:
    accounts = {"local-7": Account()}
    old = start_session("local-7", accounts, now=100)
    print("before deactivation:", permits(old, accounts, now=110))
    set_active(accounts["local-7"], False)
    print("after deactivation:", permits(old, accounts, now=120))
    set_active(accounts["local-7"], True)
    print("old session after reactivation:", permits(old, accounts, now=130))
    fresh = start_session("local-7", accounts, now=140)
    print("fresh login:", permits(fresh, accounts, now=150))
    print("at expiration:", permits(fresh, accounts, now=440))

if __name__ == "__main__":
    main()
