---
title: Output formats and views
nav: Output
description: The terminal views, the --output targets for CycloneDX and the JSON report, the result groups, and the display flags that never change the exit code.
order: 3
sources: [cli/cmd/scan.go, cli/internal/scanopts/surface.go, cli/internal/report/options.go, cli/internal/report/model.go, cli/internal/report/build.go, cli/internal/report/json.go, cli/internal/report/views.go, cli/internal/report/not_compared.go]
checked: [cli@c77a7656d]
updated: "01 Jan 2027"
---

## `--output`

`-o, --output` is repeatable. A keyword writes to stdout and replaces the terminal report; a file path writes a file and keeps the terminal report. Only one stdout keyword is allowed per run.

| Value | Writes |
|---|---|
| `json-cyclonedx` | CycloneDX 1.7 JSON to stdout |
| `json-report` | The Vulnesis JSON report (`"schema": "vulnetix/report/v1"`) to stdout |
| `json-sarif` | SARIF 2.1.0 to stdout. It holds rule findings only (SAST, secrets, containers, IaC). For `vulnesis sca` it is an empty SARIF log. |
| `*.cdx.json`, `*.cdx`, `*.bom.json`, `*.sbom.json` | CycloneDX 1.7 file, with the dependency tree |
| `*.report.json` | JSON report file |
| `*.sarif`, `*.sarif.json` | SARIF file, written only when a rule scanner ran |

Any other value fails with `cannot infer output format`. `--format` is deprecated and maps to `json-cyclonedx`.

> [!CAREFUL] SARIF does not carry dependency vulnerabilities
> To feed SCA findings to a code-scanning dashboard, use the CycloneDX SBOM or the JSON report. `vulnesis sca -o results.sarif` writes no file, because no rule scanner ran.

Snapshot links for the Resolve Platform are printed to stderr when stdout carries JSON, so piping stays clean.

### The JSON report

```json
{
  "schema": "vulnetix/report/v1",
  "counts": { "advisories": 12, "packages": 7, "byGroup": { "action": 2, "wait": 5 } },
  "packages": [ ... ],
  "meta": { ... }
}
```

Every package carries its group, its fix and, for each advisory, the verdict and the working behind it. From CLI v0.20.1 an advisory also has `codeUsage` and `codeUsageAt` (absent when not checked), and the SBOM has the properties `vulnetix:code-usage` and `vulnetix:code-usage-at`. See [Code usage](/sca/reachability/overview/#code-usage). Advisories ruled out by version are kept under `ruledOut`.

## Result groups

The report sorts packages by what to do, not only by severity.

| Group | Meaning |
|---|---|
| `action` | Exploited, reachable, on a KEV list, or malicious |
| `wait` | Affected, with no signal that raises urgency |
| `unverified` | Matched by name where the advisory's range cannot be compared with the installed version (a git commit range, for example). Still counted. Also an advisory that the distribution of an [OS package](/sca/scanning/ecosystems/#os-packages) has not confirmed, which [no gate counts](/sca/gates/fail-on/#what-the-gates-count). |
| `protected` | Has an unexpired recorded control that blocks the attack. Still affected and counted. |
| `monitored` | Has an unexpired recorded control that only detects, or a blocking rule in log-only mode |
| `not_affected` | Matched by name and ruled out by version |

An advisory is not confirmed when only the upstream project's version range matches an OS package: the distribution may have fixed its own build. It is tagged `not confirmed by the distribution`, is counted under that label in the summary, and shows no upgrade target from that range. The JSON report counts these in `counts.notConfirmedByDistribution`, and the SBOM marks them with the property `vulnetix:not-confirmed-by-distribution`.

## Packages not compared

A package that was compared with no advisory is counted and named with the reason, for example `not compared: 3 packages (2 without a known distribution, 1 lookup failed, run the scan again)`.

| Reason in the JSON report | Printed as |
|---|---|
| `unknown_distribution` | without a known distribution |
| `unknown_version` | without a usable version |
| `lookup_failed` | lookup failed, run the scan again |
| `old_server` | with a distribution that this server is too old to compare |

The JSON report lists them in `meta.notCompared` (`purl`, `reason`), and the GitHub step summary counts them. Gates and exit codes do not change for them.

One lookup compares at most 2,000 advisories of a package, newest first. For a package with more, the older ones are not compared and its earlier findings stay open. Every report view and the SARIF output say how many were left out, for example `5 advisories of 1 package not compared (it has more than one lookup takes)` (CLI v0.14.0). The JSON report lists the packages in `meta.uncheckedAdvisories`, and the SBOM in the property `vulnetix:sca/unchecked-advisories`. The scan still counts as complete.

With no findings, the first word of the `plain` view says how much was compared:

| Line starts | When |
|---|---|
| `CLEAN` | Every package was compared, or the rest lack a resolved version, a known distribution or a usable version. The line counts those. |
| `INCOMPLETE` | A lookup failed, or the server is too old to compare a distribution |
| `NOT CHECKED` | No package could be compared |

A scan that lost a lookup or an upload, or left a package uncompared for a reason other than its distribution or version, closes no earlier finding on the platform.

## Display flags

None of these changes what is found, what goes into JSON or CycloneDX, or the exit code.

| Flag | Values | Default |
|---|---|---|
| `--view` | `auto`, `packages`, `findings`, `tree`, `table`, `plain`, `json` | `auto`: `plain` in a pipe or CI, `packages` at a terminal |
| `--filter` | `kev`, `exploited`, `reachable`, `fixable`, `nofix`, `defended`, `unprotected`, `direct`, `transitive` (comma-separated, repeatable; all must match) | none |
| `--min-severity` | `low`, `medium`, `high`, `critical` | none |
| `--sort` | `threat`, `severity`, `package` | `threat` |
| `--show` | `paths`, `files`, `clean`, `scores`, `defences`, `tests` | none |
| `--hide` | `fixes`, `exploits`, `defences`, `not-affected` | none |
| `-q, --quiet` | | Print findings only; nothing when clean |
| `--explain` | advisory id, package, `name@version`, rule id or file path | Explains one finding with its evidence. Runs only what that needs and writes and uploads nothing. |
| `--color` | `auto`, `always`, `never` | `auto` |
| `--ascii` | | Plain ASCII symbols |
| `--width` | columns | terminal width, or `COLUMNS` |
| `-v`, `-vv` | | More detail. `-v` stops folding duplicate problems and adds an `in code` line ([code usage](/sca/reachability/overview/#code-usage)). |

`--filter reachable` matches `direct` and `transitive` reachability. The `semantic` signal (the package is referenced by name) is shown as `referenced` and does not count as reachable. See [Reachability](/sca/reachability/overview/).

### Superseded flags

These still work, are hidden from `--help`, and print one note at an interactive terminal (never in CI).

| Old flag | Use instead |
|---|---|
| `--no-exploits` | `--hide exploits` |
| `--no-remediation` | `--hide fixes` |
| `--show-introduced-paths`, `--paths` | `--show paths` |
| `--show-detected` | `--show files` |
| `--show-all-manifests` | `--show clean` |
| `--results-only` | `-q` |

## Files written

| Path | Content |
|---|---|
| `.vulnesis/sbom.cdx.json` | CycloneDX 1.7 SBOM: components, dependency tree, vulnerabilities, licence findings, VEX. Other passes (licence, binaries) merge into it rather than overwrite it. |
| `.vulnesis/memory.yaml` | Scan state, finding history, triage decisions and reachability evidence. Off with `--disable-memory`. |

## SBOM labels

| Flag | Effect |
|---|---|
| `--project`, `--cluster`, `--namespace`, `--environment`, `--tag key=value` | Deployment context on the SBOM and the snapshot. When a flag is absent the first set variable fills it: `VULNESIS_PROJECT`, `CI_PROJECT_NAME`; `VULNESIS_ENVIRONMENT`, `CI_ENVIRONMENT_NAME`, `ENVIRONMENT_NAME`; `VULNESIS_CLUSTER`, `CLUSTER_NAME`, `KUBERNETES_CLUSTER_NAME`; `VULNESIS_NAMESPACE`, `POD_NAMESPACE`, `KUBERNETES_NAMESPACE`. |
| `--bom-manufacturer`, `--lifecycle` | BOM authoring identity. See [SBOM](/sbom/). |
| `--vex-file <path>`, `--vex <path or https URL>` | Apply third-party VEX before gates are evaluated. Repeatable. A scan also reads the `VexSource` documents declared in `.vulnesis/config` (CLI v4.2.0). `--no-vex` ignores all of it. See [VEX in a scan](/vex/scans/vex-file/). |
