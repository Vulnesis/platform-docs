---
title: "Bugcrowd CrowdStream submissions and disclosures"
nav: "Bugcrowd"
description: "Imports Bugcrowd CrowdStream activity and disclosed reports as BUGCROWD- records, bug bounty entries and exploit evidence linked to named CVEs."
order: 813
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://bugcrowd.com/crowdstream"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "30 6 * * *"
rawEndpoint: "none"
---
This processor imports Bugcrowd's public CrowdStream activity feed. Every submission becomes a `BUGCROWD-<year>-<uuid>` record, a bug bounty entry and an exploit record. For disclosed submissions it also reads the public report page and links the CVE ids and CWEs it finds there.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `bugcrowd-json-processor` |
| Image | `go-processors:bugcrowd-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 6 * * *` UTC, daily at 06:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[Bugcrowd CrowdStream](https://bugcrowd.com/crowdstream) is a public activity feed of accepted submissions across Bugcrowd programmes, served as unauthenticated JSON at `/crowdstream.json`, 20 entries a page. The global feed covers the last seven days (around a thousand entries). Each programme also has its own feed at `/engagements/<code>/crowdstream.json`, which some programmes keep for months and which includes disclosed reports. Disclosed reports have an HTML page under `/disclosures/`. Activity is continuous; disclosures are a small share, a few a week.

Outbound host: `bugcrowd.com`. No credential and no git clone.

## Licence and passthrough

Under Bugcrowd's Standard Disclosure Terms, researchers assign report rights to Bugcrowd; disclosed reports are published with the programme owner's consent. No explicit licence for redistributing the feed is stated: check Bugcrowd's terms before redistributing. Fields are passed through as published, tagged `source` `bugcrowd`. The `BUGCROWD-` identifier, the severity mapped from priority, and the CVE and CWE ids parsed from report pages are Vulnesis-derived. If you redistribute API output, treat these records as Bugcrowd content without a granted licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id`, `created_at` year | `cveMetadata.cveId` (`BUGCROWD-<year>-<id>`), `bugBounty.reportId` | `/v2/vuln/{identifier}`, `/v2/exploits/{identifier}` |
| `title` (or `submission_state_text` when undisclosed) | `containers.cna.title`, `descriptions[].value`, `title` | `/v2/vuln/{identifier}` |
| `priority` 1 to 5 | `metrics[].cvssV3_1.baseSeverity` (critical, high, medium, low, informational; no vector or score), `bugBounty.severityRating` | `/v2/vuln/{identifier}` |
| `engagement_code`, `engagement_name` | `bugBounty.teamHandle`, `bugBounty.teamName`, `poc.affectedProducts` (vendor, product) | `/v2/exploits/{identifier}` |
| `target` | `bugBounty.assetIdentifier` | `/v2/exploits/{identifier}` |
| `amount` | `bugBounty.bountyAmount` (currency symbol and commas removed) | `/v2/exploits/{identifier}` |
| `disclosed_at`, `closed_at`, `researcher_username`, `substate` | `cveMetadata.datePublished`, `poc.author`, `bugBounty.substate` | `/v2/vuln/{identifier}`, `/v2/exploits/{identifier}` |
| `disclosure_report_url` | `references[].url`, `bugBounty.reportUrl` | `/v2/vuln/{identifier}` |
| CVE ids on the report page | aliases, `bugBounty.cveIds` | `/v2/vuln/{identifier}`, `/v2/exploits/{identifier}` |
| CWE ids, description and links on the report page | `problemTypes[]`, `descriptions[]`, `references[]` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Programmes are discovered only from the seven-day global feed; a programme with no activity that week is not re-read.
- Every submission is stored, disclosed or not. An undisclosed one carries only a status sentence such as "Submission accepted on target: ...".
- Report pages are parsed with text patterns. Each disclosure page read is marked and not fetched again, whether or not it named a CVE; a page that is not recognisably a report is not marked. Submissions that already carry CVE ids are not overwritten from the crowdstream, which carries none.
- Each CVE id found on a report page gets a minimal placeholder record if it is not yet in your VDB.
- New and changed submissions are archived to the object store when a bucket is configured.
- If the first crowdstream page cannot be read, the run fails. A run that reaches its time limit reports `task.truncated`; neither counts as a completed run, so the next scheduled run is not skipped.
- Bug bounty entries are matched to a CVE by text, so a lookup for `CVE-2024-1234` can also return entries that name `CVE-2024-12345`.
- CVE ids are taken from anywhere on the report page, so a report that cites a related CVE in its write-up is linked to it too.
- Most records are undisclosed submissions with a programme name, a target and a priority; they show bug bounty activity, not vulnerability detail.

## API endpoints

- `/v2/vuln/{identifier}`: `BUGCROWD-<year>-<id>` resolves to the submission record (`x_dataSource` `bugcrowd`); a CVE found on a report page lists it among its aliases.
- `/v2/exploits/{identifier}`: `type` `bugbounty` entries with the `bugBounty` object, and `source` `bugcrowd` exploit entries.

**Raw endpoint:** none: upstream records are archived to the object store but not served by the API.

## Scheduling

Recommended `30 6 * * *`, the published daily schedule: the global feed covers seven days, so one run a day reads every entry. Runs never overlap (Kubernetes `Forbid`). To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. Only `/tmp` is used. A run reads a few hundred JSON pages and a handful of report pages, a few megabytes, paced at half a second to a second per request, so it takes several minutes. Database growth is a few thousand records a year.

## Depends on and feeds

Runs independently. Feeds [exploit embeddings](/onprem/processors/enrich-exploit-embed/) and exploit trends in [summaries](/onprem/processors/summary-processor/). CVE placeholders are completed by [MITRE CVE](/onprem/processors/mitre-cve-json-processor/).

## Use cases

- See which CVEs were reported through Bugcrowd programmes and at what priority, with `vulnesis vdb exploits` when `VULNESIS_API_URL` points at your vdb-api.
- Watch bounty activity against vendors you depend on by programme code.
- Read disclosed reports' CWE and reference links alongside the CVE record.
