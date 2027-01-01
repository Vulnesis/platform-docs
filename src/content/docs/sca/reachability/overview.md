---
title: Reachability analysis
nav: Overview
description: How vulnesis sca and vdb vuln check whether vulnerable code in an installed package is called from your tree, the four verdicts, and what a match proves.
order: 1
sources: [cli/cmd/cli_sca.go, cli/cmd/vdb_reachability.go, cli/cmd/vdb.go, cli/cmd/scan.go, cli/internal/reachability/scanner.go, cli/internal/reachability/symbol_match.go, cli/internal/report/build.go, vdb-api/internal/handler/v2_cli_sca_reachability.go]
checked: [cli@4c8c3b7, vdb-api@4145f0a]
updated: 02 Jan 2027
---

A version match says a package is affected. Reachability asks whether the vulnerable code is on disk in the version you installed, and whether anything in your repository calls it.

The VDB derives tree-sitter S-expression queries from each advisory's affected symbols (function, method, decorator, attribute access) and returns them with the findings. The CLI runs them locally against your source with grammars compiled into the binary. Source code is never uploaded; only the verdict and match locations are.

## Modes

`--reachability` is accepted by `sca`, `scan`, `fix` and every `vdb` subcommand.

| Mode | Scans the installed package | Scans the rest of the project | Fetches queries |
|---|---|---|---|
| `both` (default) | yes | yes | yes |
| `direct` | yes | no | yes |
| `transitive` | no | yes | yes |
| `off` | no | no | no |

`off`, `none`, `false` and `0` all mean `off`. `direct` finishes in under a second; `transitive` walks the whole tree and can take 30 seconds or more on a large monorepo. Use `--reachability direct` in CI if the sweep is too slow.

## Verdicts in a scan

| Verdict | Meaning | Report signal |
|---|---|---|
| `direct` | A query matched inside the installed package's directory | `reachable` |
| `transitive` | A query matched in your code or another dependency | `reachable` |
| `unreachable` | Queries ran cleanly and matched nothing | none |
| `semantic` | No queries exist, but the advisory's affected routine, file or module names appear in your source | `referenced` |
| (empty) | No queries and no symbol hit, or the queries could not run | none |

`direct` shows that the vulnerable code is in the installed package, not that your project uses it. `unreachable` shows that no query matched, not that the code cannot be reached.

`semantic` comes from a name-matching fallback that runs when the VDB has no tree-sitter query for a CVE. It is weaker evidence than an AST match: the package's own name often matches any import. It is shown, but it does not count for `--filter reachable` and does not move a package into the `action` group.

A `reachable` signal moves a package into the `action` group. See [Result groups](/sca/scanning/output/#result-groups).

## Code usage

From CLI v0.20.1, `vulnesis sca` also says what your own code does with each vulnerable package:

| Value | Shown as | Meaning |
|---|---|---|
| `function_used` | `function used` | Your code calls a function that the advisory names |
| `imported` | `imported` | Your code imports the package |
| `no_import` | `no import seen`, on direct dependencies | No import in your own code. Another package may still use it. |

Code usage is information for you, not a reachability verdict: it changes no triage state, VEX statement or gate. For a scan recorded in your organisation, the [finding page](/sca/console/resolve/#pages) in the Resolve Platform shows it under **In your code**.

It reads JavaScript, TypeScript (also in `.vue`, `.svelte` and `.astro` files), Python, Go, Rust, Java, PHP, Ruby and C#. Kotlin, Scala, Groovy, notebooks, ERB, Haml, Slim, MDX and templ are not parsed: when one of them names the package, the finding says nothing instead of "no import seen". F# and VB are not read. A finding also says nothing when usage could not be checked.

The check stops after 30 seconds, and `--reachability off` turns it off.

| You see | Use it to |
|---|---|
| `function used` | Start here: open the file and line, then upgrade or mitigate |
| `imported` | Check whether your code takes untrusted input to the package |
| `no import seen` | Check whether the dependency can be removed, or what else loads it |

```bash
vulnesis sca --explain lodash   # the "in code" line gives the first file and line
vulnesis sca -o report.json     # codeUsage and codeUsageAt on each advisory
```

## What the Resolve Platform does with it

The scan posts verdicts to `/v2/cli.sca-reachability` after it has answered (the write does not hold the exit). In the Resolve Platform:

| Verdict | Triage state set |
|---|---|
| `unreachable` | `under_investigation` |
| `direct`, `transitive`, `semantic` | `affected` |

A CVE whose queries did not run is not posted, so it also stays `under_investigation`. A verdict never sets `not_affected`: only your decision does, [triaged](/vulnerability-management/findings/triage/) in the Resolve Platform or recorded in `.vulnesis/memory.yaml`.

## What a match means

Tree-sitter is syntactic. It does not resolve types and never runs code.

- **A match is not proof of exploitability.** A query for `_.template(x)` also matches a `template` method on any other object called `_`. Read the `captures` before marking a finding affected.
- **No match is not proof.** A query describes the vulnerable code in the library, and your code can reach it through a public function the query does not name. Reflection (`obj[name]()`), dynamic dispatch, code generation and framework wiring also hide calls, so treat "no match" in Spring, Rails or Django code with care.

| Affected package is | Transitive match | Reading |
|---|---|---|
| direct | yes | Treat as affected |
| direct | no | Check how your code calls the package before you record `not_affected` |
| transitive | yes | Unusual. The match is probably in another dependency's code. |
| transitive | no | Check how the parent package calls it before you record `not_affected` |

## Single vulnerability lookups

```bash
vulnesis vdb vuln CVE-2021-23337
vulnesis vdb vuln CVE-2021-23337 --output json --reachability direct
```

`vdb vuln` and `vdb remediation plan` fetch `GET /v2/vuln/{id}/tree-sitter` and scan the current project. Reachability is skipped on the legacy `-V v1` API. See [Output and memory](/sca/reachability/output/).

## Related

- [Languages](/sca/reachability/languages/)
- [Troubleshooting](/sca/reachability/troubleshooting/)
- [Internals](/sca/reachability/internals/)
