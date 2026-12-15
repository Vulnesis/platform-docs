---
title: "Confluent security advisories (CONFSA)"
nav: "Confluent"
description: "Imports Confluent Security Advisories (CONFSA) for Kafka-based products, keyed on the CVE they name, with Confluent Cloud CRIT records."
order: 510
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://support.confluent.io/api/v2/help_center/sections/360008413952/articles.json"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 5 * * THU"
rawEndpoint: "none"
---
Imports Confluent's security advisories, which say how upstream Apache Kafka CVEs apply to Confluent Platform and Confluent Cloud, and records which Confluent cloud services they affect.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `confluent-json-processor` |
| Image | `go-processors:confluent-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 5 * * THU` UTC, weekly on Thursday at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Confluent publishes `CONFSA-YYYY-NN` advisories in a section of its Zendesk help centre, which also holds plain security release notes. The processor pages the section through the standard Zendesk Help Center JSON API and keeps only articles titled `CONFSA-`. Confluent publishes roughly 5 to 15 advisories a year; the archive starts in 2024.

Outbound host: `support.confluent.io`. Nothing is cloned. A 403 from Zendesk's bot filter stops the run with an error and nothing written.

## Licence and passthrough

The articles are Confluent support content under Confluent's website terms; no open licence is stated, so check Confluent's terms before redistributing the text. The article body is stored and served as published, tagged `confluent`. CRIT records (the cloud-resource classification) are Vulnesis-derived. If you redistribute API output, attribute Confluent and keep the article link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| First `CVE-` id in the title or `body`; otherwise a minted `CONFSA-YYYY-NNNN` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `CONFSA-YYYY-NN` in `title`, `GHSA-` ids; other `CVE-` ids only when the primary id is minted | `x_aliases` | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `body` (HTML stripped) | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| `html_url` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `created_at` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| Product keywords in `body` (Confluent Cloud, Platform, ksqlDB, Schema Registry, Connect) | `x_crit`; CRIT records | `/v2/crit/lookup/...` |

## Processing conditions and source shortcomings

- Each article is hashed. Unchanged articles are skipped; a run within 24 hours of the last completed run exits without fetching.
- An advisory with no CVE in its title or body gets a minted `CONFSA-YYYY-NNNN` id and a GCVE issuance. The mint is remembered against the CONFSA id, so later runs reuse it.
- CRIT staging is on in the published command. One CRIT record is staged per Confluent product the text names: Confluent Cloud is marked provider-fixed and automatic, Confluent Platform as a customer version update. Articles naming no product are offered to CRIT inference instead.
- Shortcoming: many CONFSAs name their CVE only inside a linked NVD URL, which the extractor does not read, so most advisories end up under a minted id rather than the CVE.
- Shortcoming: the CVSS vector and the fixed Confluent Platform versions in the article are parsed but not stored as metrics or affected versions; the API shows no score and no fixed version for this source.
- Shortcoming: an article with no `created_at` gets publication date 0.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `confluent` under the CVE or minted id.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the advisory body.
- [`/v2/gcve/{year}/{month}`](/vdb-api/reference/endpoints/): minted issuances.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `confluent`, and `x_crit` on the record.

**Raw endpoint:** none: upstream articles are archived to the object store but not served by the API.

## Scheduling

Recommended `0 5 * * THU` (UTC), the published schedule: with a handful of advisories a year, weekly is enough. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. A run inside 24 hours of the last one exits immediately, so running more often than daily achieves nothing.

## Hardware

The published CPU and memory fit with room to spare. One or two listing pages per run, well under 1 MB. Writable `/tmp` only; nothing in `/data`. CRIT staging writes small JSON objects to your object store. Database growth: tens of records.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- Feeds [CRIT inference](/onprem/processors/crit-inference-processor/) with articles it could not classify.

## Use cases

- Tell a Confluent Cloud user whether a Kafka CVE needs any action on their side, from the CRIT record.
- Read Confluent's own advisory beside the NVD record with `vulnesis vdb advisories`, pointed at your vdb-api through `VULNESIS_API_URL`.
