---
title: "Arch Linux Security Tracker"
nav: "Arch Security Tracker"
description: "Arch Linux pacman fixed and unaffected versions per CVE from the Arch Security Tracker, so Arch hosts are judged by Arch's own records."
order: 306
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://security.archlinux.org/issues/all.json"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 5 * * *"
rawEndpoint: "none"
---
`arch-security-json-processor` loads the Arch Security Tracker's view of which pacman packages each CVE affects and the version that fixed it, so an Arch Linux host is matched against Arch's own fixes.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `arch-security-json-processor` |
| Image | `go-processors:arch-security-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 5 * * *` UTC, daily at 05:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Arch Linux Security Team maintains the [Arch Security Tracker](https://security.archlinux.org/). Its `/issues/all.json` is the complete history as one JSON array of AVG groups (about 900 KB): each group names its packages, its CVEs, a status (`Vulnerable`, `Fixed`, `Not affected`, `Unknown`, `Testing`), the version known affected and the version that fixed it. It changes when the team opens or updates groups; Arch is a rolling distribution, so there are no release branches.

Egress: `security.archlinux.org` over HTTPS. Nothing is cloned.

## Licence and passthrough

The tracker states no licence for its data. The Vulnesis licensing appendix lists the Arch Linux Issue Tracker under vendor terms where redistribution is generally permitted with attribution; check the publisher's terms. Package names and versions are served as published, as an Arch contribution on the CVE record of another source; nothing is Vulnesis-derived. If you redistribute API output, attribute these ranges to Arch Linux.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `issues[]` (CVE ids) | the CVE record the rows attach to | `/v2/vuln/{identifier}` |
| `packages[]` | `affected[].packageName`, `product`, vendor `arch` | `/v2/vuln/{identifier}/affected` |
| `fixed` | `versions[].lessThan`, `version` `0`, `versionType` `arch`, status `affected` | `/v2/vuln/{identifier}/affected`, `/fixes/registry` |
| `status` `Vulnerable` with no `fixed` | `versions[].version` `*`, status `affected` | `/v2/vuln/{identifier}/affected` |
| `status` `Not affected` with `affected` | `versions[].version` from `affected`, `lessThan` `*`, status `unaffected` | `/v2/vuln/{identifier}/affected` |
| package name | purl `pkg:alpm/arch/<name>` | `/v2/vuln/{identifier}/affected-packages` |

The group `name` (AVG id), `severity`, `type`, `ticket` and `advisories` (ASA ids) are not stored.

## Processing conditions and source shortcomings

- A group with a `fixed` version is recorded as affected below that version whatever its status, since `Testing` and older `Unknown` groups still name the fix.
- `Unknown` groups with no fix, and groups with no CVE, write nothing: a guessed range would mark packages vulnerable or clean on no evidence. Non-CVE ids are dropped.
- No aliases are written. An AVG group bundles several CVEs for separate bugs, so the group id is not an alias of any one of them.
- Each (CVE, package) is rewritten as a unit, so a group that moves from `Vulnerable` to `Fixed` does not leave the open range behind. Unchanged pairs are skipped.
- A CVE no source holds yet gets an empty placeholder under MITRE for that processor to fill.
- The feed is hashed; an unchanged feed ends the run. A body that is not a non-empty JSON array fails the run. A truncated run is not marked done.
- Shortcoming: AUR packages are not covered; they share the `alpm` purl type but are matched on upstream names only.
- Shortcoming: the tracker is maintained by hand and has no severity scoring or release data beyond one version pair per group. A group left at `Vulnerable` or `Unknown` does not prove Arch has not shipped a fix.

## API endpoints

- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/fixes/registry` return the pacman ranges.
- `/v2/vuln/{identifier}/fixes/distributions` with `distro=arch` lists the package with an `advisoryUrl` on the tracker.
- `/v2/cli.sca` uses the ranges: a package at or past the fix, or ruled out as `Not affected`, is cleared.

**Raw endpoint:** none: each changed feed is archived to the object store but not served by the API.

## Scheduling

Daily is enough for a tracker updated by hand, and the published schedule is already right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. In your own orchestration, set it in your scheduler. Runs never overlap. An unchanged feed ends the run after one download, so running more often costs little.

## Hardware

The published CPU and memory fit. `/tmp` must be writable; no scratch disk is used. Network per run is under 1 MB. The first run is the full backfill, tens of thousands of (CVE, package) ranges; later runs are usually a hash check.

## Depends on and feeds

- Run [`mitre-cve-json-processor`](/onprem/processors/mitre-cve-json-processor/) first so CVEs attach to full records.
- [`distro-repo-index-processor`](/onprem/processors/distro-repo-index-processor/) supplies the pacman package index; [`aur-fetch-processor`](/onprem/processors/aur-fetch-processor/) covers the AUR.

## Use cases

- `vulnesis scan` against your vdb-api with `VULNESIS_API_URL` judges Arch hosts by Arch's fixed versions, so CVEs Arch has fixed or ruled out are not reported.
- `vulnesis vdb fixes` shows the Arch package version that carries a fix.
- In Vulnesis's hosted Resolve Platform, the same data drives distribution-aware findings for Arch Linux.
