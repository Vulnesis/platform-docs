---
title: "Google Project Zero 0-day in the wild tracker"
nav: "Project Zero 0-day"
description: "Loads Google Project Zero's spreadsheet of 0-days exploited in the wild, with vendor, product, bug type, dates and write-up links."
order: 707
group: "Known exploited and threat activity"
sources: ["processors.json@7c297161", "https://docs.google.com/spreadsheets/d/1lkNJ0uQwbeC1ZTRrxdtuPLCIl7mlUreoKfSIgajnSyY"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 5 * * *"
rawEndpoint: "none"
---
This processor imports Google Project Zero's list of 0-day vulnerabilities seen exploited in the wild. Each entry becomes an in-the-wild exploitation record on its CVE, which is a direct-assertion signal for the Vulnesis KEV catalogue.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `gpz-0day-itw-gsheet-processor` |
| Image | `go-processors:gpz-0day-itw-gsheet-processor-<commit>` from your registry |
| Acquisition | gsheet |
| Published schedule | `0 5 * * *` UTC, daily at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[Google Project Zero](https://googleprojectzero.blogspot.com/p/0day.html) maintains a public Google Sheets tracker, "0day In the Wild", with one row per vulnerability Google believes was exploited as a 0-day. The processor downloads the tab as CSV. The sheet changes a few times a month as new 0-days are confirmed; it holds several hundred rows going back to 2014. Outbound host: `docs.google.com` (CSV export, which may redirect to `*.googleusercontent.com`). No git clone.

## Licence and passthrough

The sheet is published openly with no stated licence; treat it as Google content and attribute Project Zero when you republish. Check the publisher's terms before commercial redistribution. Vendor, product, description, dates and links are passed through, tagged with source `gpz`. The CWE assigned from the bug type and the "exploited in the wild" impact text are Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE (column A) | `cveId`, record with `source` `gpz` | `/v2/vuln/{identifier}`, `/v2/exploits/{identifier}` |
| Vendor, Product | affected vendor and product of the exploit | `/v2/exploits/{identifier}`, `/v2/google/project-zero/recent` |
| Type | CWE (for example Memory Corruption to CWE-119, refined to CWE-416 or CWE-787 from the description; XSS to CWE-79) | `/v2/vuln/{identifier}` |
| Description, Date Discovered | description text | `/v2/vuln/{identifier}` |
| Date Patched | exploit publish date | `/v2/exploits/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| Advisory, Analysis URL, Root Cause Analysis | references | `/v2/vuln/{identifier}` |
| Whole row | `zero_day_itw` reason | `/v2/vulnetix-kev` |

## Processing conditions and source shortcomings

- The CSV is fetched in full every run; if its SHA-256 matches the last stored copy, the run exits without writing.
- Each CVE gets a `gpz` record cloned from the best existing record for that CVE (CVE.org, then NVD, then GitHub, then Anchore ADP, then any). If none exists, a minimal record is created using the discovered or patched date, or the year in the CVE id. An existing `gpz` record is not refreshed.
- The sentinel `???` in date and URL columns is treated as unknown.
- Bug types without a mapping keep only the description, with no CWE.
- Rows are written in batches of 100; rows that fail are quarantined to the object store, and the CSV is archived there.
- The sheet is marked as read only when every row was reached and none failed; otherwise the next run reads it again and stores what is missing. A run cut short reports `task.truncated` with the number of rows left.
- The sheet is hand-maintained. Date Discovered is unknown for most rows, so dates rest on the patch date; vulnerability types are free text; there is no affected-version data, so these records say "exploited", not "which versions".

## API endpoints

- `/v2/vuln/{identifier}`: per-source record `gpz`.
- `/v2/exploits/{identifier}` and `/v2/vuln/{identifier}/timeline`: the in-the-wild entry.
- `/v2/google/project-zero/recent`, `/v2/google/archives` and `/v2/google/archive/{month}`.
- `/v2/vulnetix-kev` reason `zero_day_itw` (only when CISA and ENISA have not listed the CVE).

**Raw endpoint:** none: the CSV is archived to the object store but not served by the API.

## Scheduling

Daily is more than enough for a sheet that changes a few times a month, and unchanged content exits after one download, so the published schedule is right and costs almost nothing. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are generous for a CSV of under a megabyte. No scratch disk beyond `/tmp`. Database growth is a few hundred records in total.

## Depends on and feeds

Run a CVE source such as [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) first, so `gpz` records clone full metadata instead of minimal stubs. Feeds [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/).

## Use cases

- Flag dependencies or products affected by vulnerabilities used as 0-days, which usually warrant emergency patching.
- With `VULNESIS_API_URL` pointing at your vdb-api, `vulnesis vdb kev` and `vulnesis triage` surface these CVEs through the Vulnesis KEV catalogue.
