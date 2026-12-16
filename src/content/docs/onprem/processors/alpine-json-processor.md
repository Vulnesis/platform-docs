---
title: "Alpine Linux secdb"
nav: "Alpine secdb"
description: "Alpine Linux apk fixed versions per CVE from secdb, attached to existing CVE records with Docker Hub alpine image attribution."
order: 304
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://secdb.alpinelinux.org/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 5 * * *"
rawEndpoint: "none"
---
`alpine-json-processor` loads Alpine's own record of which apk package build fixes each CVE, so a scan of an Alpine host or image is judged against Alpine's fixes rather than upstream version numbers.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `alpine-json-processor` |
| Image | `go-processors:alpine-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 5 * * *` UTC, daily at 05:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Alpine Linux security team publishes secdb at [secdb.alpinelinux.org](https://secdb.alpinelinux.org/): one JSON document per release branch and repository (`v3.20/main.json`, `edge/community.json` and so on), generated from the `secfixes` comments maintainers keep in each APKBUILD. The processor reads the directory listing to discover every branch, then fetches `main` and `community` for each, about 46 documents. The feeds change whenever a maintainer records a fix in aports, so across all active branches they change most weeks.

Egress: `secdb.alpinelinux.org` over HTTPS. Nothing is cloned.

## Licence and passthrough

Alpine does not state a licence on the secdb feeds; the Vulnesis licensing appendix lists Alpine SecDB under vendor terms where redistribution is generally permitted with attribution. Check the publisher's terms. The package names and fixed versions are served as published. The processor writes no description, score or record of its own: its rows are attached to the CVE record of another source, marked as an Alpine contribution. If you redistribute API output, attribute these ranges to Alpine.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| ids listed under `secfixes` | the CVE or GHSA record the rows attach to | `/v2/vuln/{identifier}` |
| `packages[].pkg.name` | `affected[].packageName`, `product`, vendor `alpine` | `/v2/vuln/{identifier}/affected` |
| `secfixes` version key | `versions[].lessThan`, `version` `0`, `versionType` `apk`, status `affected` | `/v2/vuln/{identifier}/affected`, `/fixes/registry` |
| `secfixes` key `0` | `versions[].version` `*`, status `affected` | `/v2/vuln/{identifier}/affected` |
| package name | purl `pkg:apk/alpine/<name>` | `/v2/vuln/{identifier}/affected-packages` |

## Processing conditions and source shortcomings

- Each id is attached to the source that already holds it, preferring MITRE CVE, then NVD, then GitHub, then OSV. If no source holds it yet, an empty placeholder record is created under its natural source (CVE ids under MITRE, GHSA ids under GitHub) for that processor to fill later. Ids whose natural source would be Alpine itself are dropped.
- Ids are upper-cased and duplicates removed. Packages with no `secfixes` are skipped.
- Each feed is hashed; an unchanged feed is skipped. A run that stops at its time limit records the last package written and the next run resumes after it; the feed is only marked done after a complete pass with no errors.
- Every affected row is attributed to the `docker-hub-alpine` registry (`docker.io/library/alpine`).
- Shortcoming: the branch is not recorded. Fixes from every branch collect as separate "below this build" ranges on one package entry, and ranges are only added, never removed, so an older branch's build can sit inside a newer branch's range.
- Shortcoming: in Alpine's `secfixes` convention the `0` key lists vulnerabilities that do not affect the Alpine package. The processor stores them as affecting every version with no fix, so `/affected` shows these as unfixed. The CLI's distribution matcher ignores such wildcard rows and falls back to the upstream match.

## API endpoints

- `/v2/vuln/{identifier}` shows the rows as an Alpine ADP contribution inside the owning source's record.
- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/fixes/registry` return the apk ranges.
- `/v2/vuln/{identifier}/fixes/distributions` with `distro=alpine` lists the package, with an `advisoryUrl` on the Alpine tracker.
- `/v2/alpine/archive/{month}` and `/v2/alpine/registries` use the registry attribution; `/v2/alpine/archives` needs [`summary-processor`](/onprem/processors/summary-processor/) to have run.
- `/v2/cli.sca` uses the ranges to judge Alpine packages.

**Raw endpoint:** none: each changed feed is archived to the object store but not served by the API.

## Scheduling

Daily is enough for feeds that change when maintainers record fixes, and the published schedule is already right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. In your own orchestration, set it in your scheduler. Runs never overlap. Every run downloads all feeds to hash them, but unchanged feeds cost nothing more, so running more often costs little.

## Hardware

The published CPU and memory fit; each feed is parsed in memory and written one package at a time. `/tmp` must be writable; no scratch disk is used. Network per run is tens of megabytes. The first run writes hundreds of thousands of affected ranges and may need several runs to finish, resuming each time; later runs touch only changed feeds.

## Depends on and feeds

- Run [`mitre-cve-json-processor`](/onprem/processors/mitre-cve-json-processor/), [`ghsa-git-processor`](/onprem/processors/ghsa-git-processor/) and [`osv-json-processor`](/onprem/processors/osv-json-processor/) first so ids attach to full records rather than placeholders.
- [`alpine-apk-fetch-processor`](/onprem/processors/alpine-apk-fetch-processor/) and [`distro-repo-index-processor`](/onprem/processors/distro-repo-index-processor/) supply the package versions these ranges are compared with.

## Use cases

- `vulnesis scan` against your vdb-api with `VULNESIS_API_URL` judges Alpine packages in images by Alpine's fixed builds through `/v2/cli.sca`.
- `vulnesis vdb fixes` and `vulnesis vdb affected` name the apk build to upgrade to.
- In Vulnesis's hosted Resolve Platform, the same data appears on vulnerability pages and in the Alpine archive.
