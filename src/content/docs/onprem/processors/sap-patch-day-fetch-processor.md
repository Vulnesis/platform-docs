---
title: "SAP Security Patch Day"
nav: "SAP Patch Day"
description: "SAP Security Notes from the public monthly Patch Day pages, stored as SAP-{note} records linked to the CVEs each note fixes."
order: 526
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://support.sap.com/en/my-support/knowledge-base/security-notes-news.html"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 16 * * TUE"
rawEndpoint: "none"
---
`sap-patch-day-fetch-processor` scrapes SAP's public Security Patch Day tables and stores one record per SAP Security Note, keyed `SAP-{noteID}` and linked to its CVEs.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `sap-patch-day-fetch-processor` |
| Image | `go-processors:sap-patch-day-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 16 * * TUE` UTC, weekly on Tuesday at 16:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

SAP publishes its Security Notes on Patch Day, the second Tuesday of each month, as an HTML table on [support.sap.com](https://support.sap.com/en/my-support/knowledge-base/security-notes-news.html): one page per month for the current year and one page per year back to 2021. Each row gives the note number, primary CVE, any additional CVEs, title, product, versions, a severity label and a CVSS score. The note bodies on `me.sap.com` need an SAP customer login and are not read. A month brings roughly 6 to 30 notes.

Outbound host: `support.sap.com`. Pages are fetched one at a time with a pause between them. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists SAP under restricted terms: SAP Notes are customer-only. The processor reads only the public Patch Day pages, but SAP has not granted a redistribution licence for them: check the publisher's terms before you redistribute. Values are served as scraped, tagged `sap`. Nothing in these records is Vulnesis-derived except the description, which joins the title, product, versions and severity into one text.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| note number | `cveMetadata.cveId` as `SAP-{noteID}` | `/v2/vuln/{identifier}` |
| bold title | `containers.cna.title` | `/v2/vuln/{identifier}` |
| page month | `cveMetadata.datePublished` (second Tuesday of that month) | `/v2/vuln/{identifier}` |
| title, `Product`, `Version(s)`, severity, CVSS | `containers.cna.descriptions[].value` (one text) | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| note link, page URL, cve.org links | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| primary and `Additional CVE` ids | `x_aliases` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The published task runs with `--mode=current`: it fetches only the current month's page. A month whose page is not yet published returns not found and the run ends without error.
- `--mode=backfill` walks the yearly pages from 2021 and every month of the current year. A fresh install needs one backfill run to get history; the published schedule never does it.
- A note is rewritten only when its title, product, versions, severity, score or CVE list changes.
- Header rows and repeated note numbers on one page are skipped.
- CVE-less rows (for example malicious package notices) are stored under their `SAP-` id with no alias.
- The CVSS score and severity are not stored as metrics, and product and versions are not stored as affected entries: both reach the API only inside the description text.
- The published task passes `--emit-crit=true`, so notes whose product maps to an SAP cloud or on-premise service also produce cloud resource (CRIT) records. Their confidence is capped at medium because the note body is not readable.
- Opinion: version lists are free text ("SAP_BW 750, 752, 753") with no ranges or fixed versions, so the API cannot answer "is my version affected" for SAP. Notes revised on a past month's page after the month ends are not picked up in current mode.

## API endpoints

- `/v2/vuln/{identifier}` with `SAP-{noteID}` returns the note (`x_dataSource` `sap`); a CVE's record lists the note in `x_aliases`.
- `/v2/identifiers` with `prefix=SAP-` lists notes; `/v2/gcve` with `source=sap` lists them by date.
- `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `sap`, and `x_crit` on the CVE's record.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 16 * * TUE`, the published schedule. It catches Patch Day on the afternoon it is released and any out-of-band notes SAP adds to the month's page during later weeks. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. For the one-off history load, run the same image once with the argument `--mode=backfill` and `--emit-crit=true`. Runs never overlap. Unchanged notes are skipped, so extra runs cost one page request each.

## Hardware

The published CPU and memory fit both modes. A backfill downloads about a dozen HTML pages; a current-mode run downloads one. No writes to `/tmp` or `/data`. The source adds a few hundred records after a backfill and a handful each month.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so alias links to CVE records can be written.
- Notes the CRIT product map cannot place are queued for [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Find the SAP note that fixes a CVE with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Check cloud fix propagation for SAP SaaS services through the CRIT lookup.
- In Vulnesis's hosted Resolve Platform, the notes are found through Lookup search by note number, CVE or title.
