---
title: "Amazon Linux Security Advisories (ALAS)"
nav: "Amazon Linux ALAS"
description: "Imports Amazon Linux 1, 2 and 2023 security advisories (ALAS) from Amazon's RSS feeds, linked to the CVEs each one fixes."
order: 301
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://alas.aws.amazon.com/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 */6 * * *"
rawEndpoint: "none"
---
This processor records every Amazon Linux security advisory (ALAS) that Amazon publishes: its id, severity, package, release line and the CVEs it fixes. You can then go from a CVE to the Amazon advisory, and the other way.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `alas-rss-processor` |
| Image | `go-processors:alas-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 */6 * * *` UTC, every 6 hours from 00:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Amazon publishes the [Amazon Linux Security Center](https://alas.aws.amazon.com/) with one RSS 2.0 feed per release line:

- Amazon Linux 1: `https://alas.aws.amazon.com/alas.rss`
- Amazon Linux 2: `https://alas.aws.amazon.com/AL2/alas.rss`
- Amazon Linux 2023: `https://alas.aws.amazon.com/AL2023/alas.rss`

Amazon issues new advisories several times a week. The feeds are rolling windows of recent items, not the full archive back to 2011. Each feed is a few hundred kilobytes. No key is needed. The only outbound host is `alas.aws.amazon.com` over HTTPS. Nothing is cloned.

## Licence and passthrough

ALAS is public. The [licensing appendix](/vdb-api/sources/licensing/) lists Amazon Linux under vendor terms with redistribution generally permitted and attribution required. Check AWS's site terms for the exact wording. The advisory id, severity, package name and CVE list are passed through tagged with source `amazon`. The record title is assembled by Vulnesis from those parts. If you redistribute API output, attribute Amazon.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| advisory id in `title` (`ALAS-`, `ALAS2-`, `ALAS2023-…`) | record identifier; `x_dataSource` = `amazon` | `/v2/vuln/{identifier}` |
| `CVE-*` ids in `description` | `aliases` (both directions); `cveAliases` | `/v2/vuln/{identifier}/*`, `/v2/aws/archive/{month}` |
| severity in `title` (`critical`, `important`, `medium`, `low`) | `containers.cna.metrics` other entry of type `alas-severity`; `severity` | `/v2/vuln/{identifier}`, `/v2/aws/archive/{month}` |
| package in `title` | `affected[].packageName`, `product` (vendor `Amazon`) | `/v2/vuln/{identifier}/affected` |
| feed (AL1, AL2, AL2023) | `affected[].collectionURL`; `kind` `alas-al1`, `alas-al2`, `alas-al2023` | `/v2/vuln/{identifier}/affected`, `/v2/aws/archive/{month}` |
| `guid` or `link` | `containers.cna.references`; `advisoryUrl` | `/v2/vuln/{identifier}`, `/v2/aws/archive/{month}` |
| `pubDate` | `cveMetadata.datePublished`; `datePublished` | `/v2/vuln/{identifier}`, `/v2/aws/archive/{month}` |

## Processing conditions and source shortcomings

- There is one record per advisory, filed under the ALAS id, with `state` always `PUBLISHED`. Each CVE named in the description becomes an alias.
- An item whose title does not match the `ID (severity): package` pattern is logged and skipped.
- The processor keeps a hash of each item's link, date and description and skips unchanged items. Each feed is read independently, so one failing feed does not stop the others.
- The RSS description is used only to find CVE ids and is not stored as a description.
- The processor makes no AI calls. CRIT candidate staging exists but is off in the published command.
- Shortcoming: the feed carries no fixed version and no CVSS vector, only a four-level severity. For the fixed RPM builds, run [Amazon Linux updateinfo](/onprem/processors/amazon-updateinfo-processor/).
- Shortcoming: because the record is filed under the ALAS id, `/v2/vuln/{CVE}/fixes/distributions` does not list it for a CVE lookup. Query the ALAS id (it appears under `distro=amazon`), follow the CVE's `aliases`, or use `/v2/aws/archive/{month}`.
- Shortcoming: the feeds are rolling windows. A new install only gets advisories still in the window, and older ALAS history is not backfilled.

## API endpoints

- `/v2/vuln/{identifier}` with an ALAS id: CVE JSON 5 record with `x_dataSource` `amazon`. The ALAS id is listed in the `aliases` of each CVE it fixes.
- `/v2/vuln/{identifier}/affected`: the package, with the release line in `collectionURL`.
- `/v2/vuln/{identifier}/fixes/distributions` with `distro=amazon`, for an ALAS id.
- `/v2/aws/archives` and `/v2/aws/archive/{month}`: ALAS advisories by month, with `kind`, `severity`, `cveAliases`, `advisoryUrl` and `products`.

**Raw endpoint:** none. Each stored item is archived to the object store as JSON but not served by the API.

## Scheduling

Recommended: `0 */6 * * *`. ALAS publishes several times a week, and four runs a day keep you within hours. The published schedule is already right. Unchanged items are skipped by hash, so a run costs three small downloads.

To change it in a fork of onprem-k3s, edit where your fork renders the processor CronJobs. onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler. Runs never overlap: a run still in progress blocks the next.

## Hardware

The published CPU and memory are generous for this work. The memory limit is hard, and the Go heap is capped at 80% of it. No scratch disk is needed beyond `/tmp`. Network use is under a few megabytes per run. Storage grows by a few thousand advisories a year across the three lines. Incremental runs usually finish in seconds.

## Depends on and feeds

- Nothing must run first. CVE aliases link to CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) once that has run.
- [Amazon Linux updateinfo](/onprem/processors/amazon-updateinfo-processor/) adds the fixed builds that ALAS lacks.
- [AWS Security Bulletins](/onprem/processors/aws-security-bulletins-json-processor/) shares the `/v2/aws/archive/{month}` view.

## Use cases

- Map a CVE on an Amazon Linux host or AMI to the ALAS advisory and its severity, per release line.
- With `VULNESIS_API_URL` set to your vdb-api, `vulnesis vdb vuln` with an ALAS id returns the advisory, and `vulnesis vdb fixes` lists it under Amazon Linux.
- Rank Amazon Linux patching by Amazon's own severity, which can differ from the CVSS score other sources give.
