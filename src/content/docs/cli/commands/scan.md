---
title: scan
description: vulnesis scan runs every scanner in one pass over a directory, prints one verdict, writes one SBOM and applies one set of gates, with every flag and output.
order: 1
sources: [cli/cmd/scan.go, cli/cmd/scan_report.go, cli/cmd/scan_help.go, cli/internal/scanopts/surface.go, cli/internal/scanopts/failon.go, cli/internal/scanopts/deployment.go, cli/internal/scanopts/authorship.go, cli/internal/report/options.go, cli/cmd/quality_gate_enforce.go, cli/cmd/scan_jail.go, cli/cmd/os_purls.go]
checked: [cli@0a8bd159b, vdb-api@6df53b3]
updated: "31 Dec 2026"
---

```sh
vulnesis scan [flags]
```

`sast` takes `--language` and `--not-language`, and `sca` takes `--package-manager` and `--not-package-manager`, to scan one part of a repository. See [Granular actions](/cli/ci-cd/granular-actions/).

`scan` walks a directory, parses manifests, lockfiles, CI files and shell install commands on your machine, asks the VDB about each package version, and runs the rule-based passes over the source. It owns none of the analyses: each pass is the same code its own command runs, so `scan --only licenses --allow MIT` and `license --allow MIT` reach the same verdict. What `scan` adds is one result, one SBOM and one gate decision across all of them.

> [!CAREFUL] scan takes no positional path
> `vulnesis scan ./service` ignores `./service` and scans the current directory. Use `--path ./service`. (`report` and `analyze` do accept a positional path.)

## Passes

| Pass | Owner | Select with | Turn off with |
|---|---|---|---|
| Dependency vulnerabilities | [`sca`](/sca/) | `--only sca` | `--skip sca` |
| Static analysis | [`sast`](/sast/) | `--only sast` | `--skip sast` |
| Secret detection | [`secrets`](/secrets/) | `--only secrets` | `--skip secrets` |
| Container files | [`containers`](/sca/) | `--only containers` | `--skip containers` |
| Infrastructure as Code | [`iac`](/iac-scanning/) | `--only iac` | `--skip iac` |
| Licence policy | [`license`](/sca/) | `--only licenses` | `--skip licenses` |
| Malware in installed dependencies | [`malscan`](/malware/) | always on | `--no-malscan` |
| AI inventory (AIBOM) | [`aibom`](/sbom/) | always on | `--no-aibom` |
| Cryptography inventory (CBOM) | [`cbom`](/sbom/) | always on | `--no-cbom` |
| Dependency fixes | [`fix`](/sca/) | `--fix` | off by default |

`--only` and `--skip` take a comma-separated list and can be repeated. Two things differ from running the owner directly:

- `--rule org/repo` on `scan` runs every rule kind the pack ships. On `sast`, `secrets`, `iac` or `containers` only that command's kind runs.
- The SAST, secrets, container and IaC passes skip `.gitignore`d paths unless `--include-ignored` is set. `sca` and `malscan` always read gitignored paths, because dependency install directories usually are.

> [!IMPORTANT] Needs CLI 0.18.1 or later
> On 0.18.0, a container or IaC scan with SAST turned off (`--only containers`, `--only iac`, `--skip sast` or `--no-sast`) ran no container or IaC rules, found nothing and exited 0.

## Reading the output

Each pass prints a headline with its verdict, groups that say what to do, and a NEXT block of commands for this result. The `wrote` lines at the end list the files written:

```text
 ✖ 5 advisories in 1 package          1 need action
   1 package · 2 manifests · sca sast secrets licenses containers iac · 1.9s

 NEEDS ACTION · 1 package ─────────────────────────────────────────────────────

 ◆ CRITICAL  lodash 4.17.20  → 4.18.0                                       npm
             CVE-2021-23337 · KEV · weaponized · SSVC act
             package-lock.json +11 · one upgrade clears 5 advisories

 NEXT ─────────────────────────────────────────────────────────────────────────

   vulnesis fix                    apply 1 upgrade
   vulnesis sca --explain lodash   why each advisory applies, with the evidence
   vulnesis scan -v                scores, version checks and match evidence


 ✖ SAST 2 findings in 2 files          2 can wait
   1386 of 1902 rules ran

 CAN WAIT · 1 rule · 2 places · medium and low ────────────────────────────────

 ○ LOW       VNX-1395        Dependency on a third-party compone…  2 in 2 files

 NEXT ─────────────────────────────────────────────────────────────────────────

   vulnesis sast --explain VNX-1395  the rule, and the code in 2 places
   vulnesis scan -v                  a snippet per rule, and every file

  ✔ wrote     .vulnesis/sbom.cdx.json  SBOM
  ✔ wrote     .vulnesis/memory.yaml  memory
  ✔ wrote     .vulnesis/sast.sarif  SARIF
```

The unit is the package: the arrow is the version that clears its advisories, taken from the advisories' own ranges. When one upgrade does not clear all of them it says how many it does, for example `the upgrade clears 16 of 17 advisories`.

| Group | Means |
|---|---|
| `NEEDS ACTION` | Exploited, on a KEV list, reachable from your code, malicious, or SSVC `Act` |
| `CAN WAIT` | Affected, with none of those signals |
| `UNVERIFIED` | Matched by name, but the advisory's range cannot be compared with your version (a git commit, `*`). Still counted, except an advisory [not confirmed by the distribution](/sca/scanning/output/#result-groups). |
| `PROTECTED` | No fix, and an unexpired recorded control blocks it. Still affected and counted. |
| `MONITORED` | No fix, with a recorded detection or a block rule in log-only mode |
| `NOT AFFECTED` | Matched by name and ruled out by version |

Every finding also has a version verdict: `affected`, `unverified`, `likely not affected` or `not affected`. Only the first two count toward `--fail-on` unless `--strict` is set. An advisory that the distribution of an [OS package](/sca/scanning/ecosystems/#os-packages) has not confirmed is `unverified` and never counts. Nothing is dropped from the SBOM, SARIF or `-o json-cyclonedx`: ruled-out findings stay there with their verdict. How the version check works is on [SCA](/sca/).

Packages that could not be compared with any advisory are [counted with the reason](/sca/scanning/output/#packages-not-compared).

For a finding with no fix, `scan` looks up the block rules and detections built for it, in one request with a 20-second limit, and prints `block` and `detect` lines and a `vulnesis defend <id>` command. `--hide defences` skips the lookup. See [Virtual patching](/virtual-patching/).

Two results mean that something was not checked (CLI 0.19.0 or later). A script that matches `CLEAN` has to allow for both:

| The scan says | When | Exit code |
|---|---|---|
| `NOT CHECKED` | No package has a resolved version: generate a lock file or [pin exact versions](/sca/scanning/resolution/#without-a-lock-file) | `0` |
| `INCOMPLETE` | Rules could not be loaded or did not compile. The other results are still written, and `--github-publish` publishes nothing for the rules that did not run, so open code scanning alerts stay open | `1` |

## What to show

These change only the output, never the exit code.

| Flag | Values | Default | Effect |
|---|---|---|---|
| `--view` | `auto`, `packages`, `findings`, `tree`, `table`, `plain`, `json` | `auto` | `auto` is `plain` for a pipe, file or CI, `packages` on a terminal. `plain` is one stable ASCII line per package for scripts. `table` is the old wide table. |
| `--filter` | `kev`, `exploited`, `reachable`, `fixable`, `nofix`, `defended`, `unprotected`, `direct`, `transitive` | none | Show only findings that match all of them |
| `--min-severity` | `low`, `medium`, `high`, `critical` | none | Hide anything below |
| `--show` | `paths`, `files`, `clean`, `scores`, `defences`, `tests` | none | Add the dependency path, the detected files, clean manifests, scores, defence detail, test-code findings |
| `--hide` | `fixes`, `exploits`, `defences`, `not-affected` | none | Remove sections |
| `--sort` | `threat`, `severity`, `package` | `threat` | Order within a group |
| `-q`, `--quiet` | | off | Findings only; nothing at all when clean |
| `-v`, `-vv` | | | `-v` adds diagnostics and per-advisory version checks; `-vv` adds the raw evidence |
| `--explain <query>` | advisory id, package, `name@version`, purl, rule id or file path | | Explain one finding (below) |
| `--color` | `auto`, `always`, `never` | `auto` | `NO_COLOR` is honoured |
| `--ascii` | | off | ASCII symbols only |
| `--width <n>` | | terminal, or `COLUMNS` | Force the layout width |

Under GitHub Actions the plain view is followed by workflow-command annotations on the manifest lines, and a Markdown summary is appended to `$GITHUB_STEP_SUMMARY`.

### Explaining one finding

```sh
vulnesis scan --explain CVE-2021-23337
vulnesis scan --explain lodash@4.17.20
vulnesis iac --rule Vulnesis/opa-cigna-tf --explain CIGNA-TF-AWS-RDS-02
```

`--explain` runs only what the query needs: a package query sends only that package to the VDB and runs no rules; an advisory id looks up the packages it affects (from the last `.vulnesis/sbom.cdx.json`, else the VDB); a rule id runs that rule alone; a file path runs the rules and skips the dependency lookup. It writes no memory, SBOM, SARIF or VEX, uploads nothing, fails no gate, and exits `1` only when nothing matches. The `NEXT` commands it prints name the owning scanner and repeat your `--path`, `--exclude`, `--rule`, `--rule-registry` and `--vex-file` flags.

## When to fail

Without a gate, `scan` exits `0` whatever it finds.

```sh
vulnesis scan --fail-on high
vulnesis scan --fail-on kev,malware,unprotected
vulnesis scan --fail-on malware,unpinned,lag=1,cooldown=3d,high
vulnesis scan --fail-on high --strict
```

| `--fail-on` rule | Exits 1 when |
|---|---|
| `low`, `medium`, `high`, `critical` | Any counted finding is at or above that severity |
| `kev` | Any finding is actively exploited (CISA or EU KEV). Same as `exploit=active`. |
| `exploit=poc`, `exploit=active`, `exploit=weaponized` | Exploit maturity reaches that level: any public exploit, actively exploited, or weaponised in the wild |
| `malware` | A dependency is a known malicious package, or the malscan pass finds malware in the installed files |
| `eol` | A runtime or package is past its end-of-life date |
| `eol=<severity>` | An end-of-life component is graded at or above that severity |
| `unpinned` | A direct dependency uses a range (`^`, `~`, `>=`) instead of an exact version |
| `unprotected` | A finding has no fix and no recorded control |
| `lag=<n>` | A dependency is one of the `n` highest released versions of its package |
| `cooldown=<n>d` | A dependency version was published in the last `n` days, when the publish date is known |

| Flag | Effect |
|---|---|
| `--strict` | Also count `not affected` and `likely not affected` findings |
| `--accept-defended` | An unexpired recorded control satisfies the gates for the finding it covers |
| `--jail` | After uploading, assess the repository against the organisation's jail policy. Exits `1` on a breach and `3` when a rule cannot be evaluated. See [Quality gates](/quality-gates/). |

`lag` and `cooldown` check every resolved version in the dependency tree. A version that cannot be judged, with no known publish date or no known place among the releases, does not fail the build: it is named in a warning, ten at most with a count of the rest. The JSON report lists all of them in `meta.cooldownNotChecked` and `meta.versionLagNotChecked`.

An ignore rule from the scanned repository hides a finding on a malicious package but does not clear `malware`; see [Which rules clear the malware verdict](/malware/guides/suppression/#which-rules-clear-the-malware-verdict) and [VEX and the malware gate](/vex/scans/vex-file/#vex-and-the-malware-gate).

Rules combine: a comma list or a repeated flag. An unknown rule fails at once: `--fail-on: unknown rule "nonsense" (valid: ...)`.

> [!CAREFUL] Organisation policy wins
> When the scan runs as a real organisation, the organisation's stored quality-gate policy is fetched and applied over the gate flags. A value the organisation set overrides the flag you passed; a value it left unset leaves your flag alone. `-v` prints each override. Community scans use only the flags. See [Quality gates](/quality-gates/).

Exit codes are listed on [Exit codes](/cli/reference/exit-codes/).

### Superseded flags

They still work and are hidden from `--help`. On a terminal outside CI the first use prints `--<flag> still works; it is now <replacement>`.

| Flag | Now |
|---|---|
| `--severity <level>` | `--fail-on <level>` |
| `--block-malware` | `--fail-on malware` |
| `--block-eol` | `--fail-on eol` |
| `--block-eol-severity <s>` (still in help) | `--fail-on eol=<s>` |
| `--block-unpinned` | `--fail-on unpinned` |
| `--exploits poc\|active\|weaponized` | `--fail-on exploit=<tier>` |
| `--version-lag <n>`, `--cooldown <n>` | `--fail-on lag=<n>`, `--fail-on cooldown=<n>d` |
| `--no-exploits`, `--no-remediation` | `--hide exploits`, `--hide fixes` |
| `--show-introduced-paths`, `--paths` | `--show paths` |
| `--show-detected`, `--show-all-manifests` | `--show files`, `--show clean` |
| `--results-only` | `-q` |
| `--evaluate-sca`, `--evaluate-sast`, `--evaluate-secrets`, `--evaluate-licenses`, `--evaluate-iac`, `--enable-containers` | `--only <kind>` |
| `--no-sca`, `--no-sast`, `--no-secrets`, `--no-licenses`, `--no-iac`, `--no-containers` | `--skip <kind>` |
| `--from-memory`, with `--fresh-exploits`, `--fresh-advisories`, `--fresh-vulns` | [`vulnesis report`](/cli/commands/replay/) |
| `-f`, `--format` | `-o`, `--output` |
| `--concurrency` | Never had an effect; set `VULNESIS_SCA_CONCURRENCY` |

`--fix`, `--fix-strategy`, `--fix-manifest` and `--fix-max-major-bump` are aliases of the `--sca-autofix*` flags, not superseded.

## What to scan

| Flag | Default | Effect |
|---|---|---|
| `--path <dir>` | `.` | Directory to scan |
| `--depth <n>` | `3` | Maximum directory depth |
| `--exclude <glob>` | none | Skip matching paths (repeatable) |
| `--include-ignored` | off | Let SAST, secrets, container and IaC passes read gitignored paths |
| `--only`, `--skip` | all | Passes: `sca`, `sast`, `secrets`, `licenses`, `containers`, `iac` |
| `--reachability` | `both` | Tree-sitter reachability for the CVEs found: `direct` (the package's own directory), `transitive` (callers in the project), `both`, `off`. Needs a Pro or higher plan. |
| `--dry-run` | off | Detect and parse files, show memory, exit. No API calls and no usage event. With `--sca-autofix` it shows the fix plan, which still sends the package list, the manifests and the repository context, stored as a scan when you are signed in. |
| `--no-ci-package-analysis` | off | Skip dependencies installed by CI files (GitHub Actions, GitLab CI, CircleCI, Buildkite, Azure Pipelines, Jenkinsfiles) |
| `--no-shell-package-analysis` | off | Skip packages installed by shell scripts |
| `--no-malscan`, `--no-aibom`, `--no-cbom` | off | Skip those always-on passes |

## What to write

| Flag | Effect |
|---|---|
| `-o`, `--output <target>` | Repeatable. `json-cyclonedx`, `json-sarif` or `json-report` print that document to stdout instead of the terminal view (only one per run). A path ending `.cdx.json`, `.cdx`, `.bom.json` or `.sbom.json` gets CycloneDX; `.sarif` or `.sarif.json` gets SARIF; `.report.json` gets the JSON report. Files are written in addition to the terminal view. |
| `--disable-memory` | Do not read or write `.vulnesis/memory.yaml` |
| `--sarif-omit-ignored` | Leave ignored findings out of `malscan.sarif` |
| `--allow-repository-malware-rules` | Let an ignore rule or VEX from the scanned repository clear the malware gate (also `VULNESIS_ALLOW_REPOSITORY_MALWARE_RULES=true`) |

```sh
vulnesis scan -o dist/sbom.cdx.json -o dist/results.sarif
vulnesis scan -o json-cyclonedx > sbom.cdx.json
```

Whatever `-o` says, `scan` writes under `<path>/.vulnesis/`:

| File | When |
|---|---|
| `sbom.cdx.json` | Packages were found |
| `sast.sarif` | The rule passes found something; removed when clean |
| `containers.sarif` | `--only containers` found something |
| `malscan.sarif` | The malscan pass ran |
| `memory.yaml` | Always, unless `--disable-memory` |
| `detection-rules.rules` | IDS rules were returned for findings with no fix |

`report` replays them; [Files](/cli/reference/files/) lists everything under `.vulnesis/`. When signed in, results are also published as snapshots and their links printed; community scans print `Snapshots are skipped for unauthenticated scans.`

## Deployment context and BOM identity

Labels stamped on the SBOM and the published snapshot. Flags win; otherwise the first set environment variable is used.

| Flag | Environment fallback | Meaning |
|---|---|---|
| `--project` | `VULNESIS_PROJECT`, `CI_PROJECT_NAME` | What this is and who owns it |
| `--environment` | `VULNESIS_ENVIRONMENT`, `CI_ENVIRONMENT_NAME`, `ENVIRONMENT_NAME` | `production`, `staging`, ... |
| `--cluster` | `VULNESIS_CLUSTER`, `CLUSTER_NAME`, `KUBERNETES_CLUSTER_NAME` | Where it runs |
| `--namespace` | `VULNESIS_NAMESPACE`, `POD_NAMESPACE`, `KUBERNETES_NAMESPACE` | Namespace within the cluster |
| `--tag key=value` | | Extra label, repeatable. A pair with no `=` is dropped. |
| `--bom-manufacturer` | `VULNESIS_BOM_MANUFACTURER` | CycloneDX `metadata.manufacturer`. Defaults to the repository owner the CI system reports. |
| `--lifecycle` | | Comma list of `design`, `pre-build`, `build`, `post-build`, `operations`, `discovery`, `decommission`. An unknown phase is an error. Default: derived from what was read. |
| `--bom-author`, `--bom-supplier`, `--bom-serial`, `--bom-version`, `--bom-license`, `--bom-property`, `--bom-overlay`, `--component-*` | `VULNESIS_BOM_*`, `VULNESIS_COMPONENT_*` | The rest of the document's identity and content. See [Author and customise](/sbom/author/overview/). |

Nothing is inferred from branch names.

## Third-party VEX

| Flag | Effect |
|---|---|
| `--vex-file <file or dir>` | Apply these VEX statements before the gates (repeatable) |
| `--vex <file, dir or https URL>` | As `--vex-file`; an `https://` URL is downloaded for the run (repeatable, CLI v4.2.0 and later) |
| `--no-vex` | Ignore `--vex-file`, `--vex`, the `VexSource` documents declared in `.vulnesis/config` and the statements the Resolve Platform holds |

A scan also reads the `path` and `urls` sources of the declared [`VexSource`](/platform-iac/kinds/vex-source/) documents. For malicious packages, only some statements clear the gate; see [VEX and the malware gate](/vex/scans/vex-file/#vex-and-the-malware-gate). An authenticated scan also applies the statements the Resolve Platform holds for the repository, including those of `tea`, `s3` and `git` sources (CLI v4.4.0); community mode applies none from the Resolve Platform. A `not_affected` or `fixed` statement closes the finding of each package it names, by ecosystem, whole name and version, so `--fail-on` and `--severity` still count the same vulnerability in any other package (CLI v0.6.2). See [VEX in a scan](/vex/scans/vex-file/) and [VEX](/vex/).

## SSVC decisions

For an authenticated organization that has stored an [`SsvcPolicy`](/platform-iac/kinds/ssvc-policy/), the SSVC decision a scan reports (the `SSVC-act` tag and the `vulnetix:ssvc` property of each CycloneDX vulnerability) is made under that policy, with mission and well-being from the scanned repository's [criticality](/vulnerability-management/scope/repository-assets/). A decision made under a policy adds `vulnetix:ssvc:priority`, `:source`, `:exploitation`, `:automatable`, `:technicalImpact`, `:missionWellBeing`, and `:rule` and `:dueDays` when they apply. With no stored policy, a community-mode scan, a policy that does not compile, or a database without the policy migration, the scan keeps its previous decision and adds none of them. See [SSVC decisions](/vulnerability-management/prioritisation/ssvc/#in-the-cli-scan-and-the-remediation-plan).

## Scanner options passed through

`scan` accepts the options of the passes it runs. They are documented with their owners.

| Flags | Pass | Documented in |
|---|---|---|
| `--sca-autofix` (`--fix`), `--sca-autofix-strategy` (`safest`, `stable`, `latest`, `rolling`; default `stable`), `--sca-autofix-manifest`, `--sca-autofix-max-major-bump` (default `0`), `--yes` | fix | [SCA](/sca/) |
| `--allow`, `--allow-file`, `--license-mode` (`inclusive`, `individual`), `--policy-file`, `--exceptions-file` | license | [SCA](/sca/) |
| `-R`, `--rule <org/repo>`, `--rule-registry`, `--rule-id`, `--disable-default-rules`, `--list-default-rules`, `--suppress-test-code`, `--snippet-context` (default `-1`), `--no-cache`, `--github-publish` (`code-scanning`, `dependency-graph`), `--github-publish-dry-run` | SAST family; `--github-publish` is on [gha publish](/cli/commands/gha-publish/#publishing-from-a-scan) | [SAST](/sast/) |
| `--ignore <glob>`, `--ignore-git`, `--ignore-binaries`, `--git-history` (default on), `--git-history-max-commits` (default `500`), `--git-history-max-files` (default `5000`) | secrets | [Secrets](/secrets/) |

## Global flags

`--org-id`, `--silent`, `--no-progress`, `--no-banner`, `--no-analytics`, `--disable-memory`, `-v`. See [Global flags](/cli/reference/global-flags/).

## Tuning

| Variable | Effect |
|---|---|
| `VULNESIS_SCA_CONCURRENCY` | Parallel `cli.sca` batches. Default `6`, clamped to 1 to 16. |
| `VULNESIS_SCA_TIMEOUT` | Seconds per `cli.sca` request. Default `75`, clamped to 10 to 300. |
| `VULNESIS_SAST_WORKERS` | Concurrent rule evaluations. Default: CPU count, up to the shard ceiling. |
| `VULNESIS_SAST_SHARDS` | Concurrent compile and evaluate shards; `1` forces a single compile |
| `VULNESIS_SAST_CACHE_DIR` | Rule-result cache location (default `<user cache dir>/vulnetix/sast`), for a CI cache step |
| `VULNESIS_REACHABILITY_CONCURRENCY` | Files analysed in parallel by reachability. Default: CPU count, clamped to 1 to 32. |

All environment variables: [Environment variables](/cli/reference/environment-variables/).
