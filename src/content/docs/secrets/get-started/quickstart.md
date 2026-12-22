---
title: Quickstart
description: Scan a repository for hard-coded credentials, read the result, and fail a CI job when one is found.
order: 2
sources: [cli/cmd/specialized_scans.go, cli/cmd/scan.go, cli/internal/scanopts/surface.go, cli/internal/scanopts/failon.go, cli/cmd/exit_codes.go]
checked: [cli@c77a7656d]
updated: 23 Dec 2026
---

You need the Vulnesis CLI on your `PATH` ([installing the CLI](/cli/get-started/install/)). No sign-in is needed: without credentials the scan runs and reports locally.

## 1. Scan

Run it from the repository root:

```bash
vulnesis secrets
```

The scan reads the working tree to three directory levels and the last 500 commits. For a deep tree, raise the depth:

```bash
vulnesis secrets --depth 10
```

## 2. Read the result

The terminal report groups findings by credential: one row per distinct value, however many files hold it.

```text
 ✖ SECRETS 7 credentials in 7 places          7 to rotate
   1090 of 1902 rules ran · one value in several files counts once
   values are never printed

 ROTATE NOW · 7 credentials · committed to production code ────────────────────

 ◆ CRITICAL  Database connection string …  VNX-SEC-008     src/secrets.env:16
             committed in 45177c3, 4 months ago
 ◆ CRITICAL  PostgreSQL connection strin…  VNX-SEC-061     src/secrets.env:16
             committed in 45177c3, 4 months ago
```

Ask for the rotation steps and every place the credential appears:

```bash
vulnesis secrets --explain VNX-SEC-008
```

[Reading the report](/secrets/guides/reading-the-report/) explains each group.

## 3. Fail the build

`--fail-on` takes a severity. The run exits `1` when any secrets finding is at or above it:

```bash
vulnesis secrets --fail-on high
```

In a pipeline, keep the SARIF file for your code-scanning dashboard and print nothing when the scan is clean:

```bash
vulnesis secrets --depth 10 --fail-on high -q -o secrets.sarif
```

A GitHub Actions job:

```yaml
jobs:
  secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0          # the history pass needs the commits
      - name: Install the Vulnesis CLI
        run: curl -fsSL https://cli.vulnes.is/install.sh | sh
      - name: Scan for secrets
        run: vulnesis secrets --depth 10 --fail-on high -o secrets.sarif
```

> [!CAREFUL] Shallow clones hide history
> `actions/checkout` fetches one commit by default, so the history pass sees only that commit. Set `fetch-depth: 0`, or a depth at least as large as `--git-history-max-commits`.

## 4. Deal with a false positive

Mark the line in the source with a `nosec` comment naming the rule:

```python
EXAMPLE_KEY = "AKIAIOSFODNN7EXAMPL3"  # nosec VNX-SEC-001
```

or record a rule that the whole organisation shares:

```bash
vulnesis ignore add --category secrets --rule VNX-SEC-001 --file docs/example.env \
  --type false_positive --reason "documented example key"
```

[Suppressing findings](/secrets/guides/suppression/) covers both.

## Next

- [Flags](/secrets/reference/flags/) for every option.
- [Output and exit codes](/secrets/reference/output/) for the files written and what is uploaded.
