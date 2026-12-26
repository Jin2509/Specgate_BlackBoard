# Reports statement and branch coverage of the 25 functions under test, measured by the Lab 2 unit cases alone.
import json
import subprocess
import tempfile
from pathlib import Path

from run_mutation import REPOSITORY, TARGETS


def measure(package: str, workdir: Path) -> dict:
    """Run the Lab 2 unit cases of one package under coverage and return its report by file."""
    python = REPOSITORY / package / ".venv" / "bin" / "python"
    data_file = f"--data-file={workdir / package}.coverage"
    report = workdir / f"{package}.json"
    steps = [
        ["run", data_file, "--branch", "--source=app", "-m", "pytest", "-q", "-p", "no:cacheprovider",
         "tests/lab2_unit_cases"],
        ["json", data_file, "-q", "-o", str(report)],
    ]
    for step in steps:
        subprocess.run([python, "-m", "coverage", *step], cwd=REPOSITORY / package, check=True)
    return json.loads(report.read_text(encoding="utf-8"))["files"]


def count_function(functions: dict, name: str) -> tuple[int, int, int, int]:
    """Return covered and total statements, then covered and total branches, of one function."""
    totals = [
        entry["summary"]
        for key, entry in functions.items()
        if key == name or key.startswith(f"{name}.") or key.endswith(f".{name}")
    ]
    keys = ("covered_lines", "num_statements", "covered_branches", "num_branches")
    return tuple(sum(summary[key] for summary in totals) for key in keys)


def format_ratio(covered: int, total: int) -> str:
    return f"{covered}/{total} {covered / total:.0%}" if total else "-"


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="coverage-") as folder:
        reports = {package: measure(package, Path(folder)) for package in ("backend", "mcp_server")}
    totals = [0, 0, 0, 0]
    print(f"\n{'sheet':22}{'statements':>16}{'branches':>16}")
    for sheet, (package, path, function) in TARGETS.items():
        counts = count_function(reports[package][path]["functions"], function)
        totals = [total + count for total, count in zip(totals, counts)]
        print(f"{sheet:22}{format_ratio(*counts[:2]):>16}{format_ratio(*counts[2:]):>16}")
    statements = f"{totals[0]}/{totals[1]} {totals[0] / totals[1]:.1%}"
    branches = f"{totals[2]}/{totals[3]} {totals[2] / totals[3]:.1%}"
    print(f"{'TOTAL':22}{statements:>16}{branches:>16}")


if __name__ == "__main__":
    main()
