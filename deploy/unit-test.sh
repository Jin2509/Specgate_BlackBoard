#!/usr/bin/env bash
# Runs the Lab 2 unit cases of one function on the server's code, in a throwaway container with no data and no network.
set -euo pipefail
cd "$(dirname "$0")/.."

name="${1:-}"
name="${name#_}"
package=""
for candidate in backend mcp_server; do
  if [ -n "$name" ] && [ -f "$candidate/tests/lab2_unit_cases/test_$name.py" ]; then
    package="$candidate"
  fi
done

if [ -z "$package" ] || [ $# -gt 2 ]; then
  echo "usage: ./deploy/unit-test.sh <function> [case number], for example: ./deploy/unit-test.sh run 3" >&2
  echo "functions:" >&2
  for file in backend/tests/lab2_unit_cases/test_*.py mcp_server/tests/lab2_unit_cases/test_*.py; do
    file="${file##*/test_}"
    echo "  ${file%.py}" >&2
  done
  exit 1
fi

filter=()
if [ $# -eq 2 ]; then
  filter=(-k "$(printf 'utcid%02d' "$((10#$2))")")
fi

image="specgate-test-runner-${package//_/-}"
docker build --quiet --target test-runner --tag "$image" "$package" >/dev/null
echo "code: $(git log -1 --format='%h %s')"
docker run --rm --network none "$image" \
  pytest -v -p no:cacheprovider --runxfail "tests/lab2_unit_cases/test_$name.py" ${filter[@]+"${filter[@]}"}
