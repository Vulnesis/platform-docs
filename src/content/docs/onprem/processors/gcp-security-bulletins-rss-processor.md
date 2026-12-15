---
title: "Google Cloud security bulletins"
nav: "Google Cloud"
description: "Imports Google Cloud, Compute Engine and GKE security bulletins (GCP-YYYY-NNN) with their CVE and GHSA aliases and references."
order: 515
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://cloud.google.com/feeds/google-cloud-security-bulletins.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 12 * * *"
rawEndpoint: "none"
---
Imports Google Cloud's security bulletins, including the GKE and Compute Engine bulletins that tell customers which node or image versions fix a kernel or container-runtime CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `gcp-security-bulletins-rss-processor` |
| Image | `go-processors:gcp-security-bulletins-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `30 12 * * *` UTC, daily at 12:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Google Cloud publishes bulletins (`GCP-YYYY-NNN`) as HTML pages with three Atom feeds: the unified Google Cloud feed, the Compute Engine feed and the Kubernetes Engine feed. The processor reads all three in that order and skips a bulletin already seen in an earlier feed. The feeds carry the bulletin body as HTML. Google Cloud publishes several bulletins a month, GKE being the busiest.

Outbound host: `cloud.google.com`. Nothing is cloned.

## Licence and passthrough

Google Cloud documentation is generally published under the Creative Commons Attribution 4.0 licence unless a page says otherwise; check the bulletin page footer for your use. Text is served as published, tagged `google-cloud`. CRIT records, when turned on, are Vulnesis-derived. If you redistribute API output, attribute Google Cloud and keep the bulletin link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Entry `<title>` (bulletin id) | `cveMetadata.cveId` (`GCP-YYYY-NNN`) | `/v2/google/archive/{month}` |
| `CVE-` and `GHSA-` ids in the body | `x_aliases` on the CVE record | `/v2/vuln/{identifier}` |
| Bulletin id and first severity cell (Critical, High, Medium, Low) | `containers.cna.title`, for example `GCP-2026-027 (High)` | `/v2/vuln/{identifier}` |
| Entry body | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| `<link rel="alternate">`; every `href` in the body | `containers.cna.references` (`advisory`, `web`) | `/v2/vuln/{identifier}` |
| `Published:` line in the body | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Each bulletin is hashed from its id, update time and body; unchanged bulletins are skipped, and an edited bulletin is imported again.
- A bulletin seen in the unified feed is not processed again from the product feeds.
- Every distinct `CVE-` and `GHSA-` id in the body becomes an alias, so one bulletin can link to dozens of CVEs.
- CRIT records are not produced on the published command. Adding `--emit-crit=true` to the processor's arguments stages CRIT records per CVE and matched Google Cloud service (GKE bulletins resolve best). Products without a CRIT dictionary entry (App Engine, GDC, GKE on other clouds) are logged and skipped.
- Shortcoming: the severity is a single word for the whole bulletin, kept in the title only. No CVSS score is stored, and no per-CVE severity exists upstream.
- The description is the bulletin body as Google publishes it in the feed, HTML markup included; strip tags before showing it as plain text.
- Shortcoming: fixed versions (GKE node versions, Container-Optimized OS images) are prose in the body, not structured, so they do not appear in affected or fix routes.

## API endpoints

- [`/v2/google/archives` and `/v2/google/archive/{month}`](/vdb-api/reference/endpoints/): bulletins by month, as the Google Cloud kind.
- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a CVE record lists the bulletin in `x_aliases`; the bulletin record carries `x_dataSource` `google-cloud`.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/) for the bulletin id: text and references.
- With CRIT turned on: [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `gcp`, and `x_crit`.

**Raw endpoint:** none: bulletin payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `30 12 * * *` (UTC), the published schedule. Bulletins arrive several times a month and GKE customers act on them quickly, so daily is right. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. Each run fetches the three feeds (a few hundred KB) and writes only changed bulletins, so twice daily would also be cheap.

## Hardware

The published CPU and memory fit with room to spare. Network per run is about 350 KB. Writable `/tmp` only; nothing in `/data`. The first run imports the full history the feeds carry (hundreds of bulletins); database growth afterwards is tens of records a month plus alias and reference rows.

## Depends on and feeds

- CVE aliases connect to CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- With CRIT on, bulletins that match no mapped service are offered to [CRIT inference](/onprem/processors/crit-inference-processor/).

## Use cases

- From a kernel or runc CVE, find the GKE bulletin that says which node version to upgrade to, with `vulnesis vdb vuln` and `vulnesis vdb advisories` pointed at your vdb-api through `VULNESIS_API_URL`.
- Review Google Cloud bulletins by month from the Google archive routes.
