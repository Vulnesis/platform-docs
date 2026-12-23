---
title: "Gentoo Bugzilla security bugs"
nav: "Gentoo"
description: "Security bugs filed in Gentoo Bugzilla, each stored as a GENTOO-YYYY-bugID record with its package atom and any CVE ids named in the title."
order: 310
group: "Linux distributions"
sources: ["processors.json@7c297161", "https://bugs.gentoo.org/"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "15 */12 * * *"
rawEndpoint: "none"
---
`gentoo-rss-processor` records security bugs as Gentoo files them, so a Gentoo package with a reported vulnerability is visible before or without a CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `gentoo-rss-processor` |
| Image | `go-processors:gentoo-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 7 * * SAT` UTC, weekly on Saturday at 07:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Gentoo's [Bugzilla](https://bugs.gentoo.org/) tracks security issues under product "Gentoo Security", component "Vulnerabilities". The processor reads the Bugzilla Atom feed filtered to that product and component, one request per creation year from this year back to 2000, which keeps each answer below the 10,000 entries Bugzilla sends at most. Each entry carries the bug title (usually `category/package-version: problem`) and an HTML summary with status and severity. Gentoo files security bugs continuously, typically a handful a day.

Egress: `bugs.gentoo.org` over HTTPS. No git clone.

## Licence and passthrough

Gentoo publishes no explicit redistribution licence for Bugzilla bug content; check the publisher's terms before redistributing. The bug title is stored as the description, tagged with source `gentoo`, with a link back to the bug. The `GENTOO-YYYY-bugID` identifier and its `GCVE-110-GENTOO-YYYY-bugID` twin are Vulnesis-minted. Attribute Gentoo and keep the bug link when redistributing API output.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| bug id from `link` | `cveMetadata.cveId` (`GENTOO-YYYY-bugID`) | `/v2/vuln/{identifier}` |
| `title` | `title`, `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `CVE-` ids in `title` | `aliases` | `/v2/vuln/{identifier}/affected` |
| package atom in `title` (`dev-python/pyasn1`) | `product`, with `vendor` `Gentoo` | `/v2/vuln/{identifier}/affected` |
| `link` | `containers.cna.references` (type `issue`) | `/v2/vuln/{identifier}` |
| Creation date | `datePublished` | `/v2/vuln/{identifier}`, `/v2/gcve/{year}/{month}` |

## Processing conditions and source shortcomings

- Entries whose product is not "Gentoo Security" or component not "Vulnerabilities" are skipped.
- A bug already stored is skipped unless its content hash (id, update time, summary) has changed.
- The year in the identifier is the one already issued for that bug, else the creation year of the feed it was read from.
- The version in the title is kept only in the stored raw record; no affected version range is written. Status and resolution do not change the record state, which is always `PUBLISHED`.
- Nothing is sent to AI.
- This is a bug tracker, not Gentoo's GLSA advisories. There are no fixed versions, and the version in the title is free text.
- CVE ids appear in titles only sometimes, so many records cannot be joined to a CVE.
- Every run reads every year, under 30 requests, so a later edit to an old bug is seen on the next run. A year whose feed fails is reported and read again on the next run.

## API endpoints

- `/v2/vuln/{identifier}` with a `GENTOO-` id: the record, `x_dataSource` `gentoo`.
- `/v2/vuln/{identifier}/affected`: the package atom with `vendor` `Gentoo`.
- `/v2/vuln/{identifier}/fixes/distributions`: `distro=gentoo` entries, linking a GLSA search on `security.gentoo.org`.
- `/v2/vuln/{identifier}/remediation-plan`: Gentoo counts as a distribution source.
- `/v2/gcve/{year}/{month}`: the `GCVE-110-GENTOO-` issuances.

**Raw endpoint:** none: each parsed bug is archived as JSON to the object store but not served by the API.

## Scheduling

Recommended `15 */12 * * *`. Every run reads every year, so no schedule misses a bug; the published weekly schedule shows a new bug up to a week late, and two runs a day keep it within half a day. Stored, unchanged bugs are skipped cheaply. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

A fresh install loads the whole history on its first runs. A run that reaches its time limit reports `task.truncated` with the number of years left, and the next run passes over what is stored and goes further. The `--backfill` argument runs to completion with no soft deadline.

## Hardware

The published CPU and memory fit with room to spare. Every run downloads one feed per year, under 30 requests. Writable `/tmp` is enough. Database growth is one record per security bug, in the tens of thousands once the history is loaded.

## Depends on and feeds

No prerequisites. CVE aliases join these records to CVE data from [NVD](/onprem/processors/nist-nvd-recent-json-processor/).

## Use cases

- Track vulnerabilities reported against Gentoo packages, including ones with no CVE yet, with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Distribution context in `vulnesis vdb remediation plan` and `vulnesis vdb fixes` for Gentoo systems.
