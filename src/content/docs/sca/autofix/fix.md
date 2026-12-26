---
title: vulnesis fix
description: Plan, apply and confirm dependency fixes with your own package manager, from the command line or inside a scan.
order: 1
sources: [cli/cmd/fix.go, cli/cmd/fix_autofix.go, cli/cmd/fix_prompt.go, cli/cmd/scan.go, cli/internal/fix/plan.go, cli/internal/fix/run.go]
checked: [cli@c77a7656d]
updated: "26 Dec 2026"
---

`vulnesis fix` runs the SCA pipeline with remediation on. It finds the same vulnerabilities `vulnesis sca` finds, chooses a Safe Harbour target for each vulnerable package, edits the manifests, runs your package manager, and scans again to confirm. `vulnetix autofix` is an alias.

```bash
vulnesis fix [path] [flags]
```

The same workflow runs inside a wider scan with `--sca-autofix`:

```bash
vulnesis sca --sca-autofix --yes
vulnesis scan --sca-autofix --yes
```

## Flags

| `fix` flag | Scan-family spelling | Default | Effect |
|---|---|---|---|
| `[path]` or `--path` | `--path` | `.` | Directory to fix. The positional argument wins. |
| `--strategy` | `--sca-autofix-strategy` | `stable` | `safest`, `stable`, `latest` or `rolling`. See [Strategies](/sca/autofix/strategies/). |
| `--manifest` | `--sca-autofix-manifest` | none | Edit only this manifest: its path below the scanned folder, or its name when only one file has it |
| `--max-major-bump` | `--sca-autofix-max-major-bump` | `0` | Refuse targets crossing more than N major versions. `0` stays on the current major; a negative value removes the cap. |
| `--yes` | `--yes` | `false` | Never prompt; fix every manifest |
| `--dry-run` | `--dry-run` | `false` | Print the plan as text, also with a JSON `-o`, and stop. It still queries the VDB. |
| (always on) | `--sca-autofix` | `false` on `sca` and `scan` | Turns remediation on |

`fix` accepts every other `sca` flag: `--depth`, `--exclude`, `--output`, `--fail-on` and the display flags. The scan-family spellings work on `fix` too, but are hidden from its help. An org [quality gate](/sca/gates/org-quality-gate/) that sets `scaAutofixStrategy` or `scaAutofixMaxMajorBump` replaces `--strategy` and `--max-major-bump`.

## What a run does

1. **Scan.** Manifests are parsed and `/v2/cli.sca` returns findings and, for each package, the Safe Harbour picks.
2. **Plan.** Each vulnerable package gets a target and a method: `direct-bump`, `parent-update`, `parent-upgrade` or `override`. A version marked as malware is never chosen. A package with no acceptable target, or whose manifest edit cannot be made, is kept as manual with the reason, and the other fixes go on. See [How fixes are applied](/sca/autofix/how-fixes-apply/).
3. **Choose manifests.** With more than one manifest to fix and neither `--manifest` nor `--yes`, `fix` asks which one (`0` for all). Without a terminal it stops with `multiple manifests have autofix candidates; pass --sca-autofix-manifest or --yes in non-interactive mode`.
4. **Apply.** Manifests are edited, then the package manager runs once per manifest directory, without a terminal, so log in to private registries first. When a step fails or is interrupted, the manifests and lock files are put back and a copy of what was replaced is kept at the printed place. Installed packages may stay changed.
5. **Confirm.** An SCA-only rescan runs. A finding is confirmed as fixed only when the installed version is checked: where a lock file stands, only the versions in it count, and a package known only from an SBOM is never called fixed.
6. **Record.** Confirmed fixes are written as OpenVEX to `.vulnesis/vex-autofix.json`: `fixed` for the new version, `affected` for the one it replaced. When every version checked of a package has vulnerabilities, it is reported; when nothing can be fixed, or an install fails, such packages are written to `.vulnesis/vex-risk-accepted.json` as `affected` with no fix available. Both are posted to the scan snapshot when you are signed in.

`--dry-run` stops after step 3, prints the plan and the commands, and exits `0`. No gate is evaluated.

## Exit codes

| Code | When |
|---|---|
| `0` | Fixes applied (or nothing to fix) and the confirmation scan breached no gate. Also every `--dry-run`. |
| `1` | A manifest edit or install command failed; a gate breached on the confirmation scan; the manifest choice was needed without a terminal; or any other error |
| `3` | With `--jail`, the jail gate could not reach a verdict |

The gates run on the confirmation scan, so `vulnesis fix --fail-on high` fails only if high findings remain after the fix.

## Report

Each fix is listed as `Fixed` (the installed version was checked), `Applied, not confirmed`, `Command ran, not confirmed` (no manifest was changed) or `Not finished`. With a JSON `-o`, this text goes to stderr.

The run also prints proof-of-work counts:

| Count | Meaning |
|---|---|
| direct fixes | Declared dependencies bumped |
| transitive via parent update | Lockfile re-resolved within the parent's existing range |
| transitive via parent upgrade | The direct parent bumped to a version whose range admits the safe child |
| transitive via override | The child pinned through the package manager's override mechanism |
| unresolved deep chains | Transitive chains it could not fix |

Commands are written in the project's own package manager (`bun add cookie`, not `npm install cookie`). A skipped package gets no command when the command could install a version marked as malware, or when `fix` cannot edit its file.

## Examples

```bash
vulnesis fix --dry-run                          # the plan, nothing changed
vulnesis fix --yes                              # CI: fix everything, no prompts
vulnesis fix --strategy safest --yes            # highest stable clean release
vulnesis fix --max-major-bump 1 --yes           # allow one major version jump
vulnesis fix --manifest services/api/package.json
vulnesis fix --yes --fail-on high               # fail if high findings remain
```
