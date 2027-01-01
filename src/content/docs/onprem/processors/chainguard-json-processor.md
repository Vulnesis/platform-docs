---
title: "Chainguard security feed"
nav: "Chainguard"
description: "Chainguard apk fixed versions per CVE from the Chainguard secdb feed, attached to existing CVE records with Chainguard Images attribution."
order: 308
group: "Linux distributions"
sources: ["processors.json@7c297161", "https://packages.cgr.dev/chainguard/security.json"]
checked: ["vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "25 Dec 2026"
recommendedSchedule: "30 8 * * *"
rawEndpoint: "none"
---
`chainguard-json-processor` loads Chainguard's record of which build of each Chainguard apk package fixes a CVE, so findings in `cgr.dev/chainguard` images are judged against Chainguard's fixes, not upstream versions.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `chainguard-json-processor` |
| Image | `go-processors:chainguard-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 8 * * *` UTC, daily at 08:30 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Chainguard publishes [packages.cgr.dev/chainguard/security.json](https://packages.cgr.dev/chainguard/security.json), one JSON document in Alpine's secdb format: a list of packages, each with a `secfixes` map from fixed version to the vulnerability ids it fixes. It covers the packages Chainguard builds for its images, which overlaps with but is larger than Wolfi. Chainguard rebuilds packages continuously, so the document changes most days. It is a single file of several megabytes.

Egress: `packages.cgr.dev` over HTTPS, no credential. Nothing is cloned.

## Licence and passthrough

The feed itself carries no licence statement. Chainguard [licenses it](https://github.com/chainguard-dev/vulnerability-scanner-support/blob/main/docs/foundational_concepts.md#security-feeds) under [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/); for providers of software composition analysis the [Chainguard License for Commercial Scanners](https://www.chainguard.dev/legal/chainguard-license-for-commercial-scanners) applies instead. The processor downloads the feed to your own database, so check which of the two covers your use before you run it or redistribute the data. Package names and fixed versions are served as published, marked as a Chainguard contribution on the CVE record of another source. No description, score or Vulnesis-derived field is added. If you redistribute API output, attribute these ranges to Chainguard.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| ids listed under `secfixes` | the CVE or GHSA record the rows attach to | `/v2/vuln/{identifier}` |
| `packages[].pkg.name` | `affected[].packageName`, `product`, vendor `chainguard` | `/v2/vuln/{identifier}/affected` |
| `secfixes` version key | `versions[].lessThan`, `version` `0`, `versionType` `apk`, status `affected` | `/v2/vuln/{identifier}/affected`, `/fixes/registry` |
| `secfixes` key `0` | `versions[].version` `*`, status `affected` | `/v2/vuln/{identifier}/affected` |
| package name | purl `pkg:apk/chainguard/<name>` | `/v2/vuln/{identifier}/affected-packages` |

## Processing conditions and source shortcomings

- Each id is attached to the source that already holds it, preferring MITRE CVE, then NVD, then GitHub, then OSV. An id no source holds yet gets an empty placeholder under its natural source (CVE ids under MITRE, GHSA ids under GitHub) for that processor to fill. Ids whose natural source would be Chainguard itself are dropped.
- Ids are upper-cased and duplicates removed; packages with no `secfixes` are skipped.
- The feed is hashed and an unchanged feed is skipped. A run that stops at its time limit records the last package written and the next run resumes after it; the feed is marked done only after a complete pass with no errors.
- Every affected row is attributed to the `chainguard-images` registry (`cgr.dev/chainguard/wolfi-base`).
- Ranges are only added, never removed, so a corrected fixed version upstream leaves the old range in place beside the new one.
- In the secdb convention the `0` key lists vulnerabilities that do not affect the package. The processor stores them as affecting every version with no fix, so `/affected` shows them as unfixed. The CLI's distribution matcher ignores such wildcard rows.
- Package names containing a dot (versioned streams such as `python-3.12`) are filtered out of `/fixes/distributions` by the API's junk-vendor check; they still appear in `/affected`.

## API endpoints

- `/v2/vuln/{identifier}` shows the rows as a Chainguard ADP contribution inside the owning source's record.
- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/fixes/registry` return the apk ranges.
- `/v2/vuln/{identifier}/fixes/distributions` with `distro=chainguard` lists the package.
- `/v2/alpine/archive/{month}` (kind `chainguard-images`) and `/v2/alpine/registries` use the registry attribution; `/v2/alpine/archives` needs [`summary-processor`](/onprem/processors/summary-processor/).
- `/v2/cli.sca` uses the ranges to judge Chainguard packages.

**Raw endpoint:** none: each changed feed is archived to the object store but not served by the API.

## Scheduling

Daily matches how often scanners re-check images, and the published schedule is already right. Twice a day is reasonable if you rebuild on Chainguard updates. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. An unchanged feed ends the run after one download, so running more often costs little.

## Hardware

The published CPU and memory fit. `/tmp` must be writable; no scratch disk is used. Network per run is one download of a few megabytes. The first run writes a few hundred thousand affected ranges (about 278,000 on the hosted service) and may take several runs, resuming each time; later runs rewrite only what the changed feed touches.

## Depends on and feeds

- Run [`mitre-cve-json-processor`](/onprem/processors/mitre-cve-json-processor/), [`ghsa-git-processor`](/onprem/processors/ghsa-git-processor/) and [`osv-json-processor`](/onprem/processors/osv-json-processor/) first so ids attach to full records.
- [`wolfi-json-processor`](/onprem/processors/wolfi-json-processor/) is the community counterpart; run both if you use Wolfi-based images from either.

## Use cases

- `vulnesis scan` against your vdb-api with `VULNESIS_API_URL` judges packages in Chainguard images by Chainguard's fixed builds through `/v2/cli.sca`.
- `vulnesis vdb fixes` names the Chainguard package build that carries a fix.
- In Vulnesis's hosted Resolve Platform, the same data appears in the Alpine archive under Chainguard Images.
