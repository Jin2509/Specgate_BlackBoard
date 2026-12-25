# Command line entry: shows which account gets which part, then adds the demo data once confirmed.
import argparse
import sys
import tempfile
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine

from app.db import Base, engine

from .database import add_new_rows, check_schema, copy_rows, describe_target
from .story import build_story
from .team import DEMO_WORKSPACE_NAME, Account, Team, is_seeded, plan_team, read_accounts


def _parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="python -m app.ws.testing_seed",
        description="Add a software testing demo workspace to the accounts that already exist. Nothing is deleted.")
    parser.add_argument("--owner", help="login, email or name of the account that owns the demo workspace")
    parser.add_argument("--member", action="append", default=[], help="an account in the team; repeat for more")
    parser.add_argument("--applicant", help="the account left outside with a join request to approve")
    parser.add_argument("--confirm", help="repeat the target database name to write")
    return parser.parse_args()


def _print_plan(accounts: list[Account], team: Team) -> None:
    print(f"Accounts found: {len(accounts)}")
    print(f"  owner      {team.owner.describe()}")
    for member in team.members:
        print(f"  member     {member.describe()}")
    if team.applicant:
        print(f"  applicant  {team.applicant.describe()}")
    used = {a.id for a in (*team.people, team.applicant) if a}
    for account in accounts:
        if account.id not in used:
            print(f"  untouched  {account.describe()}")


def seed(target: Engine, team: Team) -> dict[str, int]:
    """Builds the story on a copy of the database, then adds only the new rows to the target."""
    with tempfile.TemporaryDirectory() as folder:
        scratch = create_engine(f"sqlite:///{Path(folder) / 'story.db'}", connect_args={"check_same_thread": False})
        Base.metadata.create_all(scratch)
        known = copy_rows(target, scratch)
        build_story(scratch, team)
        added = add_new_rows(scratch, target, known)
        scratch.dispose()
    return added


def main() -> None:
    # A Windows console may default to a code page that cannot print Vietnamese names.
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    arguments = _parse_arguments()
    target = describe_target()
    check_schema(engine)
    print(f"Target database: {target}")
    if is_seeded(engine):
        raise SystemExit(f"Workspace \"{DEMO_WORKSPACE_NAME}\" already exists, so the demo data is already there.")
    accounts = read_accounts(engine)
    team = plan_team(accounts, arguments.owner, arguments.member, arguments.applicant)
    _print_plan(accounts, team)
    if arguments.confirm != target:
        print(f"No data written. To write, run again with: --confirm {target}")
        return
    added = seed(engine, team)
    print("Added:")
    for table, count in added.items():
        print(f"  {table}: {count}")


if __name__ == "__main__":
    main()
