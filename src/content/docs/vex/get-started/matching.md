---
title: How statements match findings
nav: Matching
description: How the CLI matches a VEX statement to a finding, by the package's ecosystem, whole name and version, then by match basis and timestamp.
order: 2
sources: [cli/internal/vex/match.go, cli/internal/vex/apply.go, cli/internal/vex/read.go, cli/internal/cdx/parts.go, cli/cmd/vex.go]
checked: [cli@db5640c7a]
updated: 25 Dec 2026
---

`vex apply`, `bom enrich --vex` and `--vex-file`, `--vex` and declared `VexSource` documents on a scan all use one matcher. It does not require exact equality on `(vulnerability, purl)`. Exact equality is the usual reason VEX appears to do nothing: the statement is never applied and nothing reports an error.

| Case | Exact equality | This matcher |
|---|---|---|
| Statement for `pkg:npm/foo@1.2.3`, scan finds `1.2.4` | misses | matches if the statement scopes a range that includes `1.2.4` |
| Statement names a package with no version | matches nothing | covers every version |
| Vulnerability written as a URL, e.g. an NVD or pkg.go.dev link | never equals `CVE-2021-44228` | reduced to the bare id first |
| Finding reported as `GHSA-…`, statement written against the CVE | misses | matched through the statement's aliases |

## Which packages a statement reaches

A statement reaches the packages it names and no others (CLI v0.6.2). A package is its ecosystem, its whole name, scope or group included, and its version. A statement about `pkg:npm/%40acme/core` does not reach `pkg:npm/core`, and one about `pkg:npm/jquery` does not reach the NuGet package `jQuery`.

| The statement names | It reaches |
|---|---|
| A purl with a version | That version, and the others in the statement's version list |
| A purl without a version | Every version of the package |
| CycloneDX `affects[].versions` | The versions listed in `version`, except one whose own `status` says the opposite of the statement |
| A container image (`pkg:oci` or `pkg:docker`) with packages as `subcomponents` | Those packages |
| Only a container image | No finding. The scan output says the statement must name the package as a subcomponent of the image. |
| No product | Every package with that vulnerability |

An SBOM entry can list several packages for one vulnerability. When a statement is about some of them, the entry is split so each part gets its own answer. Every part keeps the vulnerability id, and each part after the first takes the entry's `bom-ref` followed by `#vex-2`, `#vex-3` and so on.

## Match bases

When several statements reach one finding, the most specific basis wins. The basis is recorded on the finding as `vulnetix:vex/match-basis`.

| Rank | Basis | The statement |
|---|---|---|
| 1 | `exact-purl` | names this exact purl, version included |
| 2 | `purl-version-listed` | lists this version |
| 3 | `purl-version-range` | scopes a range that contains this version |
| 4 | `subcomponent` | names this purl as a subcomponent of its product |
| 5 | `name-version` | matches on name and version, because neither side has a purl |
| 6 | `purl-any-version` | names the package with no version |
| 7 | `document-wide` | names no product, so it covers everything the document describes |

Between statements of the same rank, the one with the newer timestamp wins. VEX is a running assertion: a later statement about the same thing replaces an earlier one.

## Statements that matched nothing

`vex apply` lists statements that reached no finding. That is the most common reason VEX seems not to work: the documents describe a different product, or a different purl type, from the SBOM.
