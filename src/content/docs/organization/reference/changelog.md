---
title: Changelog
nav: Changelog
description: Changes to the Vulnesis service that can change your scan results, with the date each took effect, what you may notice and what to do.
order: 2
sources: [vdb-api/internal/handler/cvss_pick.go, vdb-api/internal/handler/v2_cli_sca.go, vdb-api/internal/handler/v2_scan.go, vdb-api/internal/handler/v2_triage.go, vdb-api/internal/handler/cli_persist_eol.go, vdb-api/internal/handler/v2_remediation_plan.go, cli/internal/vex/match.go, cli/cmd/vex.go]
checked: [vdb-api@d8fe8f2, vdb-api@d848eed, vdb-api@0eee17f, cli@0a8bd159b, cli@db5640c7a]
updated: "26 Dec 2026"
---

Changes to the Vulnesis service that can change your results.

## 26 Dec 2026: CLI v0.10.0

[CLI v0.10.0](/cli/get-started/install/) compares [OS packages](/sca/scanning/ecosystems/#os-packages) with the advisories of their own distribution, and says which packages it did not compare.

What changed:

- `scan` and `sca` send an OS package with its distribution, taken from the CycloneDX or SPDX document or from the image of the Dockerfile stage that installs it.
- An advisory that the distribution has not confirmed shows as unverified and fails no gate, also with `--strict`.
- A package that was compared with no advisory is [named with the reason](/sca/scanning/output/#packages-not-compared). Piped output starts `INCOMPLETE`, not `CLEAN`, when nothing is found and a lookup failed or the server is too old to compare a distribution. It starts `NOT CHECKED` when no package could be compared.
- An incomplete scan closes no finding.
- [`gha upload`](/cli/ci-cd/gha-command/) sends the full package name from an SBOM, such as `@babel/generator`.

What you may notice: OS package findings can appear or disappear, so a gated build can change its result. A script that matches `CLEAN` may now read `INCOMPLETE` or `NOT CHECKED`. The package count after `CLEAN` counts only compared packages. Findings for packages uploaded with `gha upload` can change with the full name.

What to do: update to v0.10.0 and run your pipelines. Make scripts that read piped output handle `INCOMPLETE` and `NOT CHECKED`.

## 26 Dec 2026: CLI v0.9.0

[CLI v0.9.0](/cli/get-started/install/) includes v0.8.0. It ships malscan engine v0.11.1, which can change the malware verdict in both directions.

- A Rust `build.rs` that writes a cargo config is still evidence. One that only reads or prints the path no longer is a finding, and other uses, or a config in the build's own folders, are a trigger (`CARGO-CONFIG-USE`).
- A `build.rs` that only invokes a shell (`P-CARGO-BUILD-SHELL`) is context, not evidence.
- npm install hooks have new [behavioural triggers](/malware/reference/detectors/#behavioural-detectors), for example for a hook that installs another package for the whole machine.
- The exceptions for a local address and for a vendor's own install script now read every address on the line.
- The indicator scan reads addresses in more forms, such as `https:\/\/` in JSON and `/dev/tcp/`, and reads fewer code names as hosts.
- [`vulnesis-sensor`](/virtual-patching/sensor/feeds/) no longer treats the whole of a shared host as bad because a URL indicator is on it.

What you may notice: `malscan` or `--block-malware` may fail a build that passed, or pass one that failed. New triggers show a package as SUSPICIOUS and do not fail a build on their own. The sensor no longer matches some hosts that it matched before.

What to do: update to v0.9.0 and run your pipelines. Check each new malware finding.

## 26 Dec 2026: CLI v0.7.0

[CLI v0.7.0](/cli/get-started/install/) changes which builds fail, mainly through malware ignore rules, cooldown and version lag.

- A malware ignore rule applies only when it has the category `malware` and names the finding. A rule for only a file, a line or a rule id no longer applies. See [Which rules clear the malware verdict](/malware/guides/suppression/#which-rules-clear-the-malware-verdict).
- A rule from the scanned repository, one that a scan or an inline comment uploaded, or one from a `Suppression` document hides a malware finding but no longer clears `--block-malware`. An organisation rule does, also for the `malscan` exit code.
- On `scan` and `sca`, only some VEX statements clear `--block-malware`. See [VEX and the malware gate](/vex/scans/vex-file/#vex-and-the-malware-gate).
- `--cooldown` and `--version-lag` check every version in the dependency tree. Version lag counts the highest releases by version number.
- Autofix never picks a version marked as malware, and calls a finding fixed only when the installed version was checked.
- With a JSON output, autofix text goes to stderr. `--sca-autofix-manifest` with a file name that several files have stops with an error.
- `tea share` and `tea release` accept `--visibility` only in lower case, and `tea list` JSON output is an array.
- `malscan.sarif` has its own code scanning category.
- Triage no longer accepts a risk by itself when no fix is known.
- `VULNETIX_*` variables are still not read, and each one now gets a warning. An earlier `vulnetix.app` address is refused.

What you may notice: malware findings that a rule used to hide show again, and `--block-malware` or `malscan` may fail. Organisation rules and indicators left out after review now change the `malscan` verdict and the malware pass of `scan`, so some builds pass that failed. A cooldown or version lag set on the command line or in your organisation's quality gate may fail a build that passed, and versions that cannot be judged are named. Code scanning closes the alerts that a clean malware scan left open. Findings that triage had accepted because no fix was known are open again. The message `N malware indicator(s) cleared by false-positive curation` now reads `N malware indicator(s) left out after review`; such an indicator is not proven harmless.

What to do: update to v0.7.0 and run your pipelines. Check each malware finding that shows again, and if it is harmless add the rule again with `vulnesis ignore add --scope org`. Rename any `VULNETIX_*` variable, `VULNETIX_API_URL` first if you use your own server: without the new name, requests go to `https://api-vdb.vulnes.is`. Remove code scanning configurations of older malware categories in GitHub.

## 25 Dec 2026: CLI v0.6.4

[CLI v0.6.4](/cli/get-started/install/) reads the Rust dependency tree from `Cargo.lock` only.

What you may notice: without a `Cargo.lock`, no tree is shown for a Rust crate.

What to do: update to v0.6.4.

## 25 Dec 2026: End-of-life checks recognise more packages

End-of-life checks now find a product by the address of its package, not only by its name. Angular, Next.js, Spring and Tailwind CSS are among the products that are newly recognised. Products whose support ends within the next quarter are reported too, at the severity set for that period. New findings name the date on which support ends.

What you may notice: a build may stop where it passed before, but only if it uses `--fail-on eol` or `--block-eol` itself, if your organization has **Block EOL** on, or if a Jail policy has an `EOL` rule. By default only a version that is past its end-of-life date stops a scan.

What to do: update the package to a supported version. To keep a build going meanwhile, leave out `--fail-on eol` or `--block-eol` in that build. To let end-of-life packages pass in all builds of your organization, an owner or admin can set the severity for ended support (`spec.eol.severities.retired`) to `high`: with `vulnesis config apply` and a [QualityGate document](/platform-iac/kinds/quality-gate/), or for now `vulnesis config set eol-policy --retired-severity high`. This replaces the severity you set before, so skip it if yours is already `high` or lower. It also covers end-of-life runtimes, and if your organization has no quality gate yet, scans start to list end-of-life findings. Builds with a lower `--block-eol-severity` still stop. For Jail, add an exemption for the repository. The change is in our service, so scans need no CLI update.

## 25 Dec 2026: CLI v0.6.3

[CLI v0.6.3](/cli/get-started/install/) compares the packages in a VEX statement and in a finding by type, namespace, name and version, and by the qualifiers and subpath of the statement's purl. Version ranges in a statement's version list are compared where the order of the versions is known. In doubt, a finding stays open.

What you may notice: findings may show again or be hidden, so a build with `--fail-on`, `--severity` or `vex apply --fail-on-effective` may fail or pass. A statement whose purl has a qualifier or subpath, such as `?repository_url=` or `#cmd/app`, reaches only findings whose purl says the same. When a statement matches nothing, the scan output and `vex apply` say why.

What to do: if you use VEX, update the CLI and scan again. See [How statements match findings](/vex/get-started/matching/#which-packages-a-statement-reaches). If you use Helm, run `vulnesis package-firewall helm` again to refresh the repository entry.

## 25 Dec 2026: Threat actor route answers from the malware record

`GET /v2/vuln/{identifier}/threat-actors` now answers `isMalicious: true` for every id that a source publishes as malware. Before, it did so only when Vulnesis also had an actor, an indicator or a claimed repository for it. About 264,000 malware ids that answered `false` now answer `true`. When the records cannot be read, the answer is `503`, not `false`. The answer is about the record, not about one version of a package; to ask about a version on a Pro plan, use the malware flag of [`GET /v2/packages/safety-matrix`](/vdb-api/reference/endpoints/#packages-and-products) with `version`.

What to do: if you stored earlier answers of this route, read them again.

## 25 Dec 2026: VEX statements match the exact package

[CLI v0.6.2](/cli/get-started/install/) matches a VEX `not_affected` or `fixed` statement to each package by its ecosystem, its whole name and its version. Before, a statement could also hide the same vulnerability in another package of the same SBOM entry, in another version, or in a package with the same short name in another scope, distribution or ecosystem.

What you may notice: findings that were hidden this way show again, so a build with `--fail-on`, `--severity` or `vex apply --fail-on-effective` may fail. A CycloneDX statement that lists versions applies to those versions. A statement that names only a container image matches no finding, and the scan output says to name the package as a subcomponent of the image.

What to do: if you use VEX, update the CLI and scan again. Review the findings that show again, and where a statement should cover them, name those packages in it. See [How statements match findings](/vex/get-started/matching/#which-packages-a-statement-reaches).

## 24 Dec 2026: SPDX scans need a version

`POST /v2/scan/spdx` now accepts SPDX 2.2 and 2.3 JSON documents only, and reads the version from the field `spdxVersion`. Before, it did not check the version.

What you may notice: a document without `spdxVersion`, or in SPDX 3.0, is refused with status 400 and `not an SPDX 2.2 or 2.3 JSON document`.

What to do: send the document as your SBOM tool wrote it; `spdxVersion` is a required field of SPDX 2. If your tool writes SPDX 3.0, set it to 2.3. The current CLI does not use this route, so it needs no update.

## 24 Dec 2026: Scans name known fixes

Scans now name the version that fixes a finding, when we know one for that package. Before, scans always reported no fix.

What you may notice: when we know no fix, a scan still reports `no_fix`, so `--fail-on unprotected` and policy rules on `no_fix` work as before. They may match fewer findings, because more fixes are known. Rules on `fixAvailability == 'available'` may start to match.

What to do: some earlier findings named a version of a Linux package as the fix for a library; scan again to correct them. The change is in our service, so scans need no CLI update.

## 22 Dec 2026: Corrected severity ratings

Some vulnerabilities have two CVSS ratings: one on the old 2.0 scale and one on the current 3.x or 4.0 scale. Since 26 May 2026, our scans could use the 2.0 rating when its number was higher. The 2.0 scale has no critical level, so some critical vulnerabilities were reported as high. A smaller number were rated too high. Scans now use the 3.x or 4.0 rating whenever there is one.

What you may notice: a [quality gate](/quality-gates/get-started/overview/) that blocks critical vulnerabilities may stop a build that passed before. A gate that blocks high or medium may pass a build that it stopped before.

What to do: run your scans again and review any new critical results. The correction is in our service, so scans need no CLI update. If you run Vulnesis on your own servers, [update the API image](/onprem/components/vdb-api/#image) to get it. Results saved earlier keep their old rating. Separately, the on-screen rating in `vdb vuln` could also be wrong; [CLI v0.5.3](/cli/get-started/install/) corrects that.
