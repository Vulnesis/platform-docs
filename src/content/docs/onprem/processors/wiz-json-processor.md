---
title: "Wiz vulnerability database"
nav: "Wiz"
description: "Looks up CVE and GHSA ids already in the VDB on the Wiz vulnerability database and stores Wiz's description, score and affected software."
order: 115
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://www.wiz.io/vulnerability-database"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 */6 * * *"
rawEndpoint: "none"
---
`wiz-json-processor` is an enricher: it takes CVE and GHSA ids already in your VDB that have no Wiz record yet, fetches Wiz's public page for each, and stores Wiz's view of the vulnerability as a separate `wiz` source record. It also offers cloud-resource candidates to the CRIT pipeline.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `wiz-json-processor` |
| Image | `go-processors:wiz-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 */6 * * *` UTC, every 6 hours from 00:00 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Wiz publishes a curated [vulnerability database](https://www.wiz.io/vulnerability-database) with one public page per CVE or GHSA id, updated continuously. Wiz covers a minority of ids: about half of recent CVEs, almost no bulk GHSA batches. The processor requests each page as a Next.js server-component payload and reads the record from it; there is no documented API or bulk download.

Outbound host: `www.wiz.io`.

## Licence and passthrough

The pages are subject to Wiz's website terms; the [licensing appendix](/vdb-api/sources/licensing/) lists the Wiz Vulnerability Database under "commercial or membership required". Check Wiz's terms before enabling this processor or redistributing its records. Records are served as-is, tagged with source `wiz`; the Vulnesis enrichment container and CRIT records are Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `externalId` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `name` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description` | `containers.cna.descriptions[]` (`lang` `en`) | `/v2/vuln/{identifier}` |
| `publishedAt` (milliseconds) | `cveMetadata.datePublished` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| `baseScore`, `severity` | `containers.cna.metrics[]` (score and severity, no vector) | `/v2/vuln/{identifier}` |
| `affectedSoftware[]` × `sourceFeeds[].name` | `product`, `packageName`, `vendor` (the feed name) | `/v2/vuln/{identifier}/affected` |
| `sourceUrl` | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Candidates are ids starting `CVE-` or `GHSA-` with no `wiz` record, up to 1,000 per run with a 0.6 to 0.9 second pause between requests, shared between two walks. The head walk goes forward from the last id it reached to the newest, so new CVEs are asked about within a run or two; the first run starts 7 days back. The backlog sweep uses the rest of the limit and goes backward from its own saved position, restarting from the newest when it reaches the oldest id.
- A run stopped by its time limit or by ten consecutive errors reports `truncated`, and the next run continues from the saved positions. After an error streak the position is saved before it, so those ids are asked about again.
- Before the sweep, the run fetches a canary page (`CVE-2024-3094`) and fails if it cannot extract a full record, so a site change shows as a failed run rather than a run of misses.
- A 404 stores nothing, does not count as an error, and the id stays a candidate for the next sweep. 429 and 5xx responses are retried with backoff.
- Once an id has a `wiz` record it is never fetched again, so later Wiz edits are not picked up.
- The task runs with `--emit-crit=true`. Records that name a cloud provider, service and resource type are staged as CRIT candidates in the object store; this processor does not publish them itself. Records it cannot match are offered to [crit-inference-processor](/onprem/processors/crit-inference-processor/), whose results appear labelled `wiz:ai`.
- No AI enrichment runs in this processor.
- Wiz exposes CVSS components and a score but no vector string, so `metrics` carries a score and severity only, typed v3.1 unless only v2 data exists.
- Affected rows are the cross product of software names and source feed names, with the feed (for example "GitHub Advisory Database") as `vendor` and only one platform kept per feed. Per-platform affected versions and `hasFix` are not stored.

## API endpoints

- `/v2/vuln/{identifier}` includes a `wiz` record beside the other sources; its Vulnesis container carries `x_dataSource` `wiz`.
- `/v2/vuln/{identifier}/affected` includes the Wiz software rows.
- `/v2/crit/lookup` serves CRIT records that reach publication.

**Raw endpoint:** none: each fetched page is archived to the object store but not served by the API.

## Scheduling

Recommended `0 */6 * * *` (UTC), the published schedule. Each run is a bounded slice of a sweep over every CVE and GHSA in your database, so more frequent runs finish the first sweep sooner at the cost of more requests to Wiz. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit; a run is mostly waiting on the request pause, about 15 minutes for 1,000 ids. No scratch disk beyond `/tmp`. Network volume is up to 1,000 page payloads per run. A full backlog sweep over a few hundred thousand ids takes months at four runs a day and adds tens of thousands of records.

## Depends on and feeds

Needs CVE and GHSA records first: [MITRE CVE](/onprem/processors/mitre-cve-json-processor/), [GHSA](/onprem/processors/ghsa-git-processor/) and the NVD processors. Feeds [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- A second curated description and score for a CVE in `vulnesis vdb vuln` answers against your vdb-api (`VULNESIS_API_URL`).
- Cloud resource context for CVEs through `/v2/crit/lookup`, after [crit-inference-processor](/onprem/processors/crit-inference-processor/) has run.
