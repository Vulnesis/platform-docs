---
title: "Wolfi security feed"
nav: "Wolfi"
description: "Wolfi OS apk fixed versions per CVE from the Wolfi secdb feed, attached to existing CVE records with Wolfi image attribution."
order: 309
group: "Linux distributions"
sources: ["processors.json@7c297161", "https://packages.wolfi.dev/os/security.json"]
checked: ["vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "25 Dec 2026"
recommendedSchedule: "0 9 * * *"
rawEndpoint: "none"
---
`wolfi-json-processor` loads Wolfi's record of which build of each Wolfi apk package fixes a CVE, so findings in Wolfi-based images are judged against Wolfi's fixes, not upstream versions.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `wolfi-json-processor` |
| Image | `go-processors:wolfi-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 9 * * *` UTC, daily at 09:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `6ca6c55edd09`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Wolfi project publishes [packages.wolfi.dev/os/security.json](https://packages.wolfi.dev/os/security.json), generated from the advisories it keeps in its `wolfi-dev/advisories` repository. It is one JSON document in Alpine's secdb format, about 5 MB, covering roughly 1,500 packages: each package has a `secfixes` map from fixed version to the vulnerability ids it fixes. Wolfi is a rolling distribution with frequent rebuilds, so the document changes most days.

Egress: `packages.wolfi.dev` over HTTPS, no credential. Nothing is cloned.

## Licence and passthrough

The feed itself carries no licence statement. Chainguard [licenses it](https://github.com/chainguard-dev/vulnerability-scanner-support/blob/main/docs/foundational_concepts.md#security-feeds) under [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/); for providers of software composition analysis the [Chainguard License for Commercial Scanners](https://www.chainguard.dev/legal/chainguard-license-for-commercial-scanners) applies instead. The processor downloads the feed to your own database, so check which of the two covers your use before you run it or redistribute the data. The [Wolfi advisories repository](https://github.com/wolfi-dev/advisories/blob/main/LICENSE) names the same two licences. Package names and fixed versions are served as published, marked as a Wolfi contribution on the CVE record of another source. No description, score or Vulnesis-derived field is added. If you redistribute API output, attribute these ranges to Wolfi.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| ids listed under `secfixes` | the CVE or GHSA record the rows attach to | `/v2/vuln/{identifier}` |
| `packages[].pkg.name` | `affected[].packageName`, `product`, vendor `wolfi` | `/v2/vuln/{identifier}/affected` |
| `secfixes` version key | `versions[].lessThan`, `version` `0`, `versionType` `apk`, status `affected` | `/v2/vuln/{identifier}/affected`, `/fixes/registry` |
| `secfixes` key `0` | `versions[].version` `*`, status `affected` | `/v2/vuln/{identifier}/affected` |
| package name | purl `pkg:apk/wolfi/<name>` | `/v2/vuln/{identifier}/affected-packages` |

## Processing conditions and source shortcomings

- Each id is attached to the source that already holds it, preferring MITRE CVE, then NVD, then GitHub, then OSV. An id no source holds yet gets an empty placeholder under its natural source (CVE ids under MITRE, GHSA ids under GitHub) for that processor to fill. Ids whose natural source would be Wolfi itself are dropped.
- Ids are upper-cased and duplicates removed; packages with no `secfixes` are skipped.
- The feed is hashed and an unchanged feed is skipped. A run that stops at its time limit records the last package written and the next run resumes after it, so a large first load completes over successive runs; the feed is marked done only after a complete pass with no errors.
- Every affected row is attributed to the `wolfi-images` registry.
- Ranges are only added, never removed, so a corrected fixed version upstream leaves the old range beside the new one.
- In the secdb convention the `0` key lists vulnerabilities that do not affect the package, which Wolfi uses for its not-affected and false-positive findings. The processor stores them as affecting every version with no fix, so `/affected` shows them as unfixed. The CLI's distribution matcher ignores such wildcard rows.
- The feed carries only the outcome. The reasoning in Wolfi's advisories (why a CVE does not apply) is not in the feed and not in the API.

## API endpoints

- `/v2/vuln/{identifier}` shows the rows as a Wolfi ADP contribution inside the owning source's record.
- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/fixes/registry` return the apk ranges.
- `/v2/vuln/{identifier}/fixes/distributions` with `distro=wolfi` lists the package, except names containing a dot, which the API's junk-vendor check filters out.
- `/v2/alpine/archive/{month}` (kind `wolfi-images`) and `/v2/alpine/registries` use the registry attribution; `/v2/alpine/archives` needs [`summary-processor`](/onprem/processors/summary-processor/).
- `/v2/cli.sca` uses the ranges to judge Wolfi packages.

**Raw endpoint:** none: each changed feed is archived to the object store but not served by the API.

## Scheduling

Daily matches how often scanners re-check images, and the published schedule is already right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. An unchanged feed ends the run after one download, so running more often costs little.

## Hardware

The published CPU and memory fit. `/tmp` must be writable; no scratch disk is used. Network per run is one download of about 5 MB. The first run writes tens of thousands of affected ranges and has needed several runs on the hosted service, resuming each time; later runs rewrite only what changed.

## Depends on and feeds

- Run [`mitre-cve-json-processor`](/onprem/processors/mitre-cve-json-processor/), [`ghsa-git-processor`](/onprem/processors/ghsa-git-processor/) and [`osv-json-processor`](/onprem/processors/osv-json-processor/) first so ids attach to full records.
- [`chainguard-json-processor`](/onprem/processors/chainguard-json-processor/) covers Chainguard's larger package set in the same format.

## Use cases

- `vulnesis scan` against your vdb-api with `VULNESIS_API_URL` judges packages in Wolfi-based images by Wolfi's fixed builds through `/v2/cli.sca`.
- `vulnesis vdb fixes` and `vulnesis vdb affected` name the Wolfi build to upgrade to.
- In Vulnesis's hosted Resolve Platform, the same data appears in the Alpine archive under Wolfi images.
