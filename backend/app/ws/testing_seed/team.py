# Reads the accounts the database already has and gives each a part in the demo team.
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.ws import models as m

DEMO_WORKSPACE_NAME = "Kiểm thử BlackBoard"
TEAM_SIZE_MAX = 4


@dataclass(frozen=True)
class Account:
    id: str
    name: str
    logins: tuple[str, ...]
    has_key: bool
    owned_count: int
    membership_count: int

    def describe(self) -> str:
        key = "" if self.has_key else "  (no API key yet)"
        return f"{self.name}  <{', '.join(self.logins)}>{key}"


@dataclass(frozen=True)
class Team:
    owner: Account
    members: tuple[Account, ...]
    applicant: Account | None

    @property
    def people(self) -> tuple[Account, ...]:
        return (self.owner, *self.members)


def read_accounts(engine: Engine) -> list[Account]:
    """Accounts that can sign in, the most used first: owners of shared workspaces, then people with a key."""
    with Session(engine) as session:
        shared = list(session.scalars(select(m.Workspace).where(m.Workspace.kind == "shared")))
        shared_ids = {workspace.id for workspace in shared}
        accounts = []
        for user in session.scalars(select(m.User).order_by(m.User.created_at, m.User.id)):
            logins = tuple(session.scalars(select(m.OAuthAccount.login).where(m.OAuthAccount.user_id == user.id)))
            if not logins:
                continue
            memberships = session.scalars(select(m.Member.workspace_id).where(m.Member.user_id == user.id,
                                                                              m.Member.left_at.is_(None)))
            accounts.append(Account(
                id=user.id, name=user.display_name, logins=logins,
                has_key=session.get(m.ProviderKey, user.id) is not None,
                owned_count=sum(1 for workspace in shared if workspace.owner_id == user.id),
                membership_count=len(shared_ids & set(memberships))))
    return sorted(accounts, key=lambda a: (-a.owned_count, not a.has_key, -a.membership_count))


def is_seeded(engine: Engine) -> bool:
    with Session(engine) as session:
        return session.scalar(select(m.Workspace.id).where(m.Workspace.name == DEMO_WORKSPACE_NAME)) is not None


def _find(accounts: list[Account], wanted: str) -> Account:
    needle = wanted.casefold()
    found = [a for a in accounts if needle in (x.casefold() for x in (*a.logins, a.name, a.id))]
    if len(found) != 1:
        problem = "No account" if not found else "More than one account"
        raise SystemExit(f"{problem} matches \"{wanted}\". Use a login or email address from the list.")
    return found[0]


def plan_team(accounts: list[Account], owner: str | None, members: list[str], applicant: str | None) -> Team:
    """Named accounts are taken as asked; the rest are filled from the ranking."""
    if len(accounts) < 2:
        raise SystemExit("The demo needs at least two accounts that have signed in. Sign in with another one first.")
    head = _find(accounts, owner) if owner else accounts[0]
    asking = _find(accounts, applicant) if applicant else None
    chosen = [_find(accounts, name) for name in members]
    taken = {head.id, *(a.id for a in chosen), *([asking.id] if asking else [])}
    if len(taken) != 1 + len(chosen) + bool(asking):
        raise SystemExit("One account was given two parts.")
    spare = [a for a in accounts if a.id not in taken]
    if not chosen:
        # One spare account stays outside, so the owner has a join request to approve.
        keep_outside = 1 if not asking and len(spare) > 1 else 0
        chosen = spare[:min(TEAM_SIZE_MAX - 1, len(spare) - keep_outside)]
        spare = spare[len(chosen):]
    if not chosen:
        raise SystemExit("The demo needs at least one member besides the owner.")
    return Team(owner=head, members=tuple(chosen), applicant=asking or (spare[0] if spare else None))
