---
title: "Elastic security announcements (ESA)"
nav: "Elastic"
description: "Imports Elastic Security Announcements (ESA) for Elasticsearch, Kibana and the Elastic Stack, keyed on the CVE, with Elastic Cloud CRIT records."
order: 513
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://discuss.elastic.co/c/announcements/security-announcements/31.rss"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "15 */6 * * *"
rawEndpoint: "none"
---
Imports Elastic's security announcements for Elasticsearch, Kibana, Logstash, Beats, Fleet and related products, and records whether Elastic Cloud and the self-managed Stack are affected.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `elastic-rss-processor` |
| Image | `go-processors:elastic-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 9 * * *` UTC, daily at 09:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Elastic posts each announcement (`ESA-YYYY-NN`, titled like `Kibana 8.x.y Security Update (ESA-YYYY-NN)`) in the Security Announcements category of its Discourse forum. The processor reads that category's RSS 2.0 feed, which holds only the latest 30 topics. Elastic posts several announcements a month, often in batches with a release.

Outbound host: `discuss.elastic.co`. Nothing is cloned. Because the feed only carries the latest 30 items, a new install starts from those 30; older announcements are not backfilled.

## Licence and passthrough

The announcements are Elastic content on Elastic's forum, under Elastic's website terms; no open licence is stated, so check Elastic's terms before redistributing the text. Text is served as published, tagged `elastic`. CRIT records are Vulnesis-derived. If you redistribute API output, attribute Elastic and keep the announcement link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| First `CVE-` id in `<description>`; otherwise a minted `ESA-YYYY-NNNN` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `ESA-YYYY-NN` and `GHSA-` ids in `<title>`; other CVEs only when the primary id is minted | `x_aliases` | `/v2/vuln/{identifier}` |
| `<title>` (without the ESA suffix) | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<description>` (HTML stripped) | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| `<link>` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| Product in `<title>` | `x_crit`; CRIT records for `elastic_cloud` and the self-managed product | `/v2/crit/lookup/...` |

## Processing conditions and source shortcomings

- Each announcement is hashed and keyed on its URL. Unchanged ones are skipped; an announcement Elastic edits in place is imported again.
- An announcement with no CVE gets a minted `ESA-YYYY-NNNN` id and a GCVE issuance; the mint is reused on later runs.
- When the primary id is a CVE, other CVEs in the same announcement are not linked to it (co-listed CVEs are treated as a bundle, not aliases); the `ESA-` and `GHSA-` links stay.
- The `ESA-` id and any `GHSA-` id not held by another source get a bare placeholder record under `elastic` with no title and no date.
- CRIT staging is on in the published command: one record for Elastic Cloud (provider-fixed, automatic) and one for the named self-managed product, `vex_status` `fixed`.
- A run within 24 hours of the last completed run exits without fetching. With a fixed daily cron this means only every second day does work, because each run starts slightly less than 24 hours after the previous one finished.
- Shortcoming: the feed carries no CVSS score, affected versions or fixed versions in structured form, so the API shows none for this source.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `elastic` under the CVE or minted id.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the announcement text.
- [`/v2/gcve/{year}/{month}`](/vdb-api/reference/endpoints/): minted issuances.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `elastic`, and `x_crit` on the record.

**Raw endpoint:** none: announcement payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `15 */6 * * *` (UTC). Because of the 24-hour gate, the published daily schedule only imports every second day. Starting every six hours gives a real run about every 30 hours, and the starts in between exit after one database read. Since the feed holds 30 items, even weekly runs would not lose announcements, only delay them. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping.

## Hardware

The published CPU and memory fit with room to spare. One feed request per real run, well under 1 MB. Writable `/tmp` only; nothing in `/data`. Database growth: tens of records a month.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- Announcements that match no mapped product are offered to [CRIT inference](/onprem/processors/crit-inference-processor/).

## Use cases

- Tell Elastic Cloud users whether an Elastic CVE needs action on their side, from the CRIT record.
- Read Elastic's announcement beside the NVD record with `vulnesis vdb advisories`, pointed at your vdb-api through `VULNESIS_API_URL`.
