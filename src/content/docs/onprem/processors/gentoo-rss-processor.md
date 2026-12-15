---
title: "Gentoo Bugzilla security bugs"
nav: "Gentoo"
description: "Security bugs filed in Gentoo Bugzilla, each stored as a GENTOO-YYYY-bugID record with its package atom and any CVE ids named in the title."
order: 310
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://bugs.gentoo.org/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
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
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Gentoo's [Bugzilla](https://bugs.gentoo.org/) tracks security issues under product "Gentoo Security", component "Vulnerabilities". The processor reads the Bugzilla Atom feed filtered to that product and component and to bugs created in the last day. Each entry carries the bug title (usually `category/package-version: problem`) and an HTML summary with status and severity. Gentoo files security bugs continuously, typically a handful a day.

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
- The year in the identifier is the current year at run time, not the bug's creation year. A bug created on 31 December and read on 1 January gets the next year's id, and a later backfill would store it again under its real year.
- The version in the title is kept only in the stored raw record; no affected version range is written. Status and resolution do not change the record state, which is always `PUBLISHED`.
- Nothing is sent to AI.
- Shortcoming: this is a bug tracker, not Gentoo's GLSA advisories. There are no fixed versions, and the version in the title is free text.
- Shortcoming: CVE ids appear in titles only sometimes, so many records cannot be joined to a CVE.
- Shortcoming: the feed covers bugs created in the last day only. Later edits to an older bug are not seen.

## API endpoints

- `/v2/vuln/{identifier}` with a `GENTOO-` id: the record, `x_dataSource` `gentoo`.
- `/v2/vuln/{identifier}/affected`: the package atom with `vendor` `Gentoo`.
- `/v2/vuln/{identifier}/fixes/distributions`: `distro=gentoo` entries, linking a GLSA search on `security.gentoo.org`.
- `/v2/vuln/{identifier}/remediation-plan`: Gentoo counts as a distribution source.
- `/v2/gcve/{year}/{month}`: the `GCVE-110-GENTOO-` issuances.

**Raw endpoint:** none: each parsed bug is archived as JSON to the object store but not served by the API.

## Scheduling

Recommended `15 */12 * * *`. The feed only lists bugs created in the last 24 hours, so the published weekly schedule loses about six days of bugs in every seven. Two runs a day overlap the window; bugs seen twice are skipped cheaply. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (it has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or in your own scheduler. Runs never overlap.

A fresh install loads only the last day. To load history, run the image once with the `--backfill` argument, for example as a one-off Job copied from the CronJob with that argument added. Backfill reads one feed per year since 2000 and may outlast the Job time limit; rerunning it is safe, as stored, unchanged bugs are skipped.

## Hardware

The published CPU and memory fit with room to spare. A scheduled run downloads a feed of a few hundred kilobytes; a backfill downloads one feed per year. Writable `/tmp` is enough. Database growth is one record per security bug, in the tens of thousands after a full backfill.

## Depends on and feeds

No prerequisites. CVE aliases join these records to CVE data from [NVD](/onprem/processors/nist-nvd-recent-json-processor/). [gcve-github-publisher](/onprem/processors/gcve-github-publisher/) and [gcve-review-sweeper](/onprem/processors/gcve-review-sweeper/) act on the GCVE issuances it writes.

## Use cases

- Track vulnerabilities reported against Gentoo packages, including ones with no CVE yet, with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Distribution context in `vulnesis vdb remediation plan` and `vulnesis vdb fixes` for Gentoo systems.
