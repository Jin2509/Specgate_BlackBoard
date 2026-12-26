# Measures how many injected faults the Lab 2 unit cases detect, working on a copy of the source.
import argparse
import ast
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
from collections import Counter
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[3]

# Workbook sheet -> (package, source file, function under test).
TARGETS = {
    "create_workspace": ("backend", "app/ws/routers/workspaces.py", "create_workspace"),
    "get_workspace": ("backend", "app/ws/routers/workspaces.py", "get_workspace"),
    "_create_by_code": ("backend", "app/ws/routers/join.py", "_create_by_code"),
    "post_message": ("backend", "app/ws/routers/channels.py", "post_message"),
    "ask": ("backend", "app/ws/routers/conversations.py", "ask"),
    "_history": ("backend", "app/ws/routers/conversations.py", "_history"),
    "run": ("backend", "app/ws/commands.py", "run"),
    "reopen": ("backend", "app/ws/board.py", "reopen"),
    "add_highlight": ("backend", "app/ws/routers/channels.py", "add_highlight"),
    "create_private": ("backend", "app/ws/routers/private_highlights.py", "create_private"),
    "passage_status": ("backend", "app/ws/service.py", "passage_status"),
    "decide": ("backend", "app/ws/board.py", "decide"),
    "write_decision": ("backend", "app/ws/board.py", "write_decision"),
    "create_email_session": ("backend", "app/ws/routers/auth.py", "create_email_session"),
    "save_key": ("backend", "app/ws/routers/me.py", "save_key"),
    "build": ("backend", "app/ws/context.py", "build"),
    "send": ("backend", "app/ws/routers/private_highlights.py", "send"),
    "summarize_for_team": ("backend", "app/ws/routers/conversations.py", "summarize_for_team"),
    "update_join_request": ("backend", "app/ws/routers/join.py", "update_join_request"),
    "build_brief": ("backend", "app/ws/board.py", "build_brief"),
    "create_task": ("backend", "app/ws/tasks.py", "create_task"),
    "claim_task": ("backend", "app/ws/tasks.py", "claim_task"),
    "update_status": ("backend", "app/ws/tasks.py", "update_status"),
    "create_token": ("backend", "app/ws/routers/me.py", "create_token"),
    "read_channel": ("mcp_server", "app/specgate/tools.py", "read_channel"),
}
# Helpers in another module that hold part of the behaviour a sheet describes.
EXTRA_HELPERS = {
    "read_channel": [("app/specgate/shapes.py", name) for name in ("messages", "fit", "clip")],
}
# mutmut leaves decorated functions alone, so these registrations are removed from the copy.
REGISTRARS = {"router", "mcp"}
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)


def is_registration(decorator: ast.expr) -> bool:
    """Tell whether the decorator only registers a route or a tool."""
    target = decorator.func if isinstance(decorator, ast.Call) else decorator
    return isinstance(target, ast.Attribute) and getattr(target.value, "id", None) in REGISTRARS


def unregister(source: str, lifted: set[str]) -> str:
    """Drop route decorators and move the named nested tools to module level, where mutmut can reach them."""
    tree = ast.parse(source)
    lines = source.splitlines(keepends=True)
    removed: set[int] = set()
    moved: list[str] = []
    replacements: dict[int, str] = {}
    for outer in tree.body:
        if not isinstance(outer, FUNCTIONS):
            continue
        for node in [outer, *(child for child in outer.body if isinstance(child, FUNCTIONS))]:
            registrations = [item for item in node.decorator_list if is_registration(item)]
            if not registrations:
                continue
            for item in registrations:
                removed.update(range(item.lineno - 1, item.end_lineno))
            if node is not outer and node.name in lifted:
                body = "".join(lines[node.lineno - 1:node.end_lineno])
                moved.append(textwrap.dedent(body))
                removed.update(range(node.lineno - 1, node.end_lineno))
                call = ast.unparse(registrations[0])
                replacements[node.lineno - 1] = f"{' ' * node.col_offset}{call}({node.name})\n"
    kept = [replacements.get(number, "" if number in removed else line) for number, line in enumerate(lines)]
    return "".join(kept) + "".join(f"\n\n{body}" for body in moved)


def list_local_helpers(source: str, function: str, excluded: set[str]) -> list[str]:
    """Name the functions of the same module that the function calls, directly or through another helper."""
    tree = ast.parse(source)
    defined = {node.name: node for node in tree.body if isinstance(node, FUNCTIONS)}
    nested = {child.name: child for node in defined.values() for child in node.body if isinstance(child, FUNCTIONS)}
    pending, found = [function], []
    while pending:
        node = defined.get(pending.pop()) or nested.get(function)
        for name in (child.id for child in ast.walk(node) if isinstance(child, ast.Name)):
            if name in defined and name not in excluded and name not in found and name != function:
                found.append(name)
                pending.append(name)
    return found


def list_patterns(package: str, sheet: str) -> list[str]:
    """Build the mutant name patterns that belong to one sheet."""
    _, path, function = TARGETS[sheet]
    source = (REPOSITORY / package / path).read_text(encoding="utf-8")
    under_test = {name for _, other_path, name in TARGETS.values() if other_path == path}
    functions = [(path, function)]
    functions += [(path, name) for name in list_local_helpers(source, function, under_test)]
    functions += EXTRA_HELPERS.get(sheet, [])
    return [f"{Path(file).with_suffix('').as_posix().replace('/', '.')}.x_{name}__mutmut_*" for file, name in functions]


def prepare_copy(package: str, workdir: Path) -> Path:
    """Copy the package into the work directory and configure mutmut there."""
    target = workdir / package
    shutil.rmtree(target, ignore_errors=True)
    ignored = shutil.ignore_patterns("__pycache__", "*.pyc", "verification")
    for folder in ("app", "tests"):
        shutil.copytree(REPOSITORY / package / folder, target / folder, ignore=ignored)
    shutil.copy(REPOSITORY / package / "pyproject.toml", target / "pyproject.toml")
    mutated: dict[str, set[str]] = {}
    for sheet, (owner, path, function) in TARGETS.items():
        if owner == package:
            mutated.setdefault(path, set()).add(function)
            for helper_path, _ in EXTRA_HELPERS.get(sheet, []):
                mutated.setdefault(helper_path, set())
    for path in (target / "app").rglob("*.py"):
        relative = path.relative_to(target).as_posix()
        path.write_text(unregister(path.read_text(encoding="utf-8"), mutated.get(relative, set())), encoding="utf-8")
    only_mutate = "".join(f"\n    {path}" for path in sorted(mutated))
    (target / "setup.cfg").write_text(
        f"[mutmut]\nsource_paths=app\nonly_mutate={only_mutate}\n"
        "pytest_add_cli_args_test_selection=tests/lab2_unit_cases\n"
        # A case that waits for a known defect to be fixed says nothing about a mutant.
        "pytest_add_cli_args=\n    -m\n    not xfail\n",
        encoding="utf-8",
    )
    return target


def run_package(package: str, sheets: list[str], workdir: Path) -> dict[str, dict[str, str]]:
    """Run mutmut for the sheets of one package and return the status of each mutant by sheet."""
    target = prepare_copy(package, workdir)
    mutmut = REPOSITORY / package / ".venv" / "bin" / "mutmut"
    patterns = {sheet: list_patterns(package, sheet) for sheet in sheets}
    every_pattern = sorted({pattern for group in patterns.values() for pattern in group})
    log = workdir / f"{package}.log"
    with log.open("w", encoding="utf-8") as output:
        run = subprocess.run([mutmut, "run", *every_pattern], cwd=target, stdout=output, stderr=subprocess.STDOUT)
    if run.returncode != 0:
        sys.exit(f"mutmut failed for {package}; see {log}")
    listing = subprocess.run([mutmut, "results", "--all", "True"], cwd=target, capture_output=True, text=True,
                             check=True).stdout
    statuses = dict(re.findall(r"^\s*(\S+__mutmut_\d+): (.+)$", listing, flags=re.MULTILINE))
    return {
        sheet: {
            name: status
            for name, status in statuses.items()
            if any(name.startswith(pattern.rstrip("*")) for pattern in group)
        }
        for sheet, group in patterns.items()
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run mutation testing against the Lab 2 unit cases.")
    parser.add_argument("sheets", nargs="*", help="workbook sheet names; all sheets when omitted")
    parser.add_argument("--workdir", type=Path, help="keep the mutated copies here for `mutmut show`")
    arguments = parser.parse_args()
    unknown = sorted(set(arguments.sheets) - set(TARGETS))
    if unknown:
        parser.error(f"unknown sheets: {', '.join(unknown)}")
    selected = arguments.sheets or list(TARGETS)
    workdir = (arguments.workdir or Path(tempfile.mkdtemp(prefix="mutation-"))).resolve()
    workdir.mkdir(parents=True, exist_ok=True)

    results: dict[str, dict[str, str]] = {}
    for package in ("backend", "mcp_server"):
        sheets = [sheet for sheet in selected if TARGETS[sheet][0] == package]
        if sheets:
            results |= run_package(package, sheets, workdir)

    totals: Counter[str] = Counter()
    print(f"{'sheet':22}{'mutants':>8}{'detected':>10}{'survived':>10}{'no test':>9}{'score':>8}")
    survivors = []
    for sheet in selected:
        counts = Counter(results[sheet].values())
        total = sum(counts.values())
        detected = counts["killed"] + counts["timeout"]
        totals.update(mutants=total, detected=detected, survived=counts["survived"], untested=counts["no tests"])
        survivors += [f"{sheet}: {name} ({status})" for name, status in results[sheet].items()
                      if status not in ("killed", "timeout")]
        score = f"{detected / total:.0%}" if total else "n/a"
        print(f"{sheet:22}{total:>8}{detected:>10}{counts['survived']:>10}{counts['no tests']:>9}{score:>8}")
    score = f"{totals['detected'] / totals['mutants']:.1%}" if totals["mutants"] else "n/a"
    print(f"{'TOTAL':22}{totals['mutants']:>8}{totals['detected']:>10}{totals['survived']:>10}"
          f"{totals['untested']:>9}{score:>8}")
    report = workdir / "survivors.txt"
    report.write_text("\n".join(survivors) + "\n", encoding="utf-8")
    print(f"\nUndetected mutants: {report}\nInspect one with: cd {workdir}/<package> && mutmut show <name>")


if __name__ == "__main__":
    main()
