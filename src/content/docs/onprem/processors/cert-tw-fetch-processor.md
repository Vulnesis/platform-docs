---
title: "TWCERT/CC vulnerability notes (Taiwan)"
nav: "TWCERT/CC"
description: "Scrapes TWCERT/CC vulnerability notes (TVN ids) from the Taiwan CERT website, with Chinese and English text, CVSS and CVE aliases."
order: 611
group: "Government and CERT advisories"
sources: ["processors.json@7c297161", "https://www.twcert.org.tw/tw/lp-132-1.html"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 10 * * *"
rawEndpoint: "none"
---
`cert-tw-fetch-processor` reads the TWCERT/CC vulnerability note listing and detail pages and stores each note under its TVN id, with the CVEs it names as aliases.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-tw-fetch-processor` |
| Image | `go-processors:cert-tw-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 6 * * *` UTC, daily at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

TWCERT/CC, Taiwan's computer emergency response team, publishes vulnerability notes (TVN ids such as `TVN-202603009`) for products from Taiwanese vendors, most coordinated as a CNA. There is no structured feed: the processor reads the paginated HTML listing (60 notes a page) and then each note's Chinese page and, when it exists, its English page. A few notes are added each week. See [twcert.org.tw](https://www.twcert.org.tw/tw/lp-132-1.html).

Outbound host: `www.twcert.org.tw` (HTTPS). Nothing is cloned.

## Licence and passthrough

The site states no licence for the notes; the Vulnesis licensing appendix lists TWCERT under "implicit or no stated licence". Check the publisher's terms before redistributing. Text, CVSS and references are served as scraped, tagged `cert-tw`. Vulnesis-derived content: the CVSS v4.0 vector derived from the description by fixed rules, and the appended "Affected Products" and "Solution" sections, which are TWCERT text moved into the description. If you redistribute API output, attribute TWCERT/CC.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `TVN ID` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `CVE ID` (plus CVE ids found in the text) | `aliases` | `/v2/info/{identifier}` |
| Page title (English, else Chinese) | `containers.cna.title` | `/v2/vuln/{identifier}` |
| Description, Affected Products, Solution | `descriptions[]` with `lang` `zh-TW` and `en` | `/v2/vuln/{identifier}/advisories` |
| `CVSS` row (vector and score) | `metrics[].cvssV4_0`, `cvssV3_1`, `cvssV3_0` or `cvssV2_0` | `/v2/vuln/{identifier}` |
| Note URL, English URL, links in the description | `references[].url` | `/v2/vuln/{identifier}/advisories` |
| Public date | `datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The record id is the TVN id, not the CVE. A CVE lookup finds the TWCERT record through the alias; it does not add a `cert-tw` record under the CVE itself.
- Notes without a CVE are stored too, under their TVN id.
- Every run reads the whole listing, about 20 pages. The listing gives no change time, so a stored note's detail pages are read again once they are 30 days old, which picks up TWCERT corrections. Notes not stored yet come first.
- If a detail page cannot be fetched, a note not stored yet is stored from the listing row (title and CVE ids only, no description, no date), and the page is tried again on the next run, then after 2, 4, 8 and 16 days, then every 30 until it succeeds.
- A run that reaches its time limit reports `task.truncated` with a `remaining` count, and the next run continues with the notes left. On an empty database the full history (about two thousand notes) takes several runs.
- A score without a vector is labelled CVSS v2.0.
- No affected product rows are written; "Affected Products" is free text appended to the description, in Chinese for both languages.
- No AI calls are made.
- HTML scraping breaks silently when TWCERT changes its page layout; a run that stores nothing for weeks is the symptom.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `containers.adp[].x_dataSource` `cert-tw`; `TVN-...` ids work as `{identifier}`, and CVE ids resolve through the alias.
- `/v2/info/{identifier}`: `sources[].name` includes `cert-tw`.
- `/v2/vuln/{identifier}/advisories`: Chinese and English `descriptions` and the TWCERT `references`.
- `/v2/search/vulns`: English descriptions are searchable. Chinese text is not matched, and `lang=zh-TW` does not select it because the route shortens the tag to `zh`.

**Raw endpoint:** none: each note as parsed is archived to the object store but not served by the API.

## Scheduling

Recommended: `0 10 * * *` (UTC), 18:00 in Taiwan, after the day's notes are posted. The published schedule runs at 14:00 Taiwan time and can miss notes posted that afternoon until the next day; either is acceptable for a source this small. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. Every run reads the listing, about 20 requests, and then only the notes that are due, so running more often costs little.

## Hardware

The published CPU and memory are ample. No scratch disk beyond a writable `/tmp`. A run makes about 20 listing requests; each due note costs two page fetches and about two seconds of pacing. The database gains one record per note, a few thousand in total.

## Depends on and feeds

No other processor has to run first. The CVE aliases link these notes to CVE records from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and the NVD processors. No other processor consumes this output.

## Use cases

- Track vulnerabilities in products from Taiwanese vendors that may not reach NVD with useful detail: `vulnesis vdb vuln TVN-...` or `vulnesis vdb advisories <CVE>` with `VULNESIS_API_URL` set to your vdb-api.
- Read the Chinese original next to the English translation when the two disagree, through `/v2/vuln/{identifier}/advisories`.
- In Vulnesis's hosted Resolve Platform, the notes appear in Lookup search and the advisories view.
