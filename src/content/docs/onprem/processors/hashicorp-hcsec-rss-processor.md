---
title: "HashiCorp security bulletins (HCSEC RSS)"
nav: "HashiCorp HCSEC"
description: "Imports recent HashiCorp security bulletins (HCSEC) keyed on the CVE, with CVSS, and CRIT records for HCP and self-managed Vault, Consul and others."
order: 517
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://discuss.hashicorp.com/c/security-bulletins/52.rss"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "45 */6 * * *"
rawEndpoint: "none"
---
Imports recent HashiCorp security bulletins keyed on the CVE they fix, with HashiCorp's CVSS vector, and records whether the HashiCorp Cloud Platform (HCP) service and the self-managed product are affected.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `hashicorp-hcsec-rss-processor` |
| Image | `go-processors:hashicorp-hcsec-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 17 * * *` UTC, daily at 17:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

HashiCorp posts `HCSEC-YYYY-NN` bulletins in the Security category of its Discourse forum. The processor reads the category's RSS feed (the published URL redirects to the current category path), which lists only the most recent topics; older bulletins come from [HashiCorp archive](/onprem/processors/hashicorp-discuss-fetch-processor/). HashiCorp publishes one or two bulletins a month for Vault, Consul, Boundary, Terraform, Nomad, Packer and others.

Outbound host: `discuss.hashicorp.com`. Nothing is cloned.

## Licence and passthrough

The bulletins are HashiCorp content on its forum, under HashiCorp's website terms; no open licence is stated, so check those terms before redistributing the text. Text and the CVSS vector are served as published, tagged `hashicorp`. The score and severity are computed from the vector, and CRIT records are Vulnesis-derived. If you redistribute API output, attribute HashiCorp and keep the bulletin link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| First `CVE-` id in `<description>`; otherwise a minted `HCSEC-YYYY-NNNN` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `HCSEC-YYYY-NN` in `<title>`, `GHSA-` ids; other CVEs only when the primary id is minted | `x_aliases` | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<description>` (HTML stripped) | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| First `CVSS:3.x/...` vector in `<description>` | `containers.cna.metrics` (`cvssV3_1` or `cvssV3_0`) | `/v2/vuln/{identifier}` |
| `<link>` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| Product keyword in the bulletin | `x_crit`; CRIT records for HCP and self-managed | `/v2/crit/lookup/...` |

## Processing conditions and source shortcomings

- A bulletin with no CVE gets a minted `HCSEC-YYYY-NNNN` id and a GCVE issuance; the mint is reused on later runs.
- When the primary id is a CVE, other CVEs in the same bulletin are not linked to it (co-listed CVEs are treated as a bundle, not aliases); the HCSEC and GHSA links stay.
- CRIT staging is on in the published command: for each matched product, one record for the HCP managed service and one for the self-managed install.
- A run within 24 hours of the last completed run exits without fetching. With a fixed daily cron only every second day does work, because each run starts slightly less than 24 hours after the previous one finished.
- Every bulletin in the feed is written again on each real run: the unchanged-content check compares against the wrong id and never matches. The writes are idempotent, so this costs time, not correctness.
- Shortcoming: only the first CVSS vector in the text is kept, so a bulletin covering several CVEs with different scores carries one score for all.
- Shortcoming: affected and fixed versions are prose; the API shows no version ranges for this source.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `hashicorp` under the CVE or minted id.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the bulletin text.
- [`/v2/gcve/{year}/{month}`](/vdb-api/reference/endpoints/): minted issuances.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `hashicorp`, and `x_crit` on the record.

**Raw endpoint:** none: bulletin payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `45 */6 * * *` (UTC). Because of the 24-hour gate, the published daily schedule only imports every second day; starting every six hours gives a real run about every 30 hours, and the starts in between exit after one database read. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping.

## Hardware

The published CPU and memory fit with room to spare. One feed request per real run, well under 1 MB. Writable `/tmp` only; nothing in `/data`. Database growth: one or two records a month.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- Overlaps with [HashiCorp archive](/onprem/processors/hashicorp-discuss-fetch-processor/), which keys the same bulletins on the HCSEC id.
- Bulletins that match no mapped product are offered to [CRIT inference](/onprem/processors/crit-inference-processor/).

## Use cases

- Tell HCP Vault or Consul users whether a CVE needs action on their side, from the CRIT record.
- Score and read HashiCorp's bulletin beside the NVD record with `vulnesis vdb vuln` and `vulnesis vdb advisories`, pointed at your vdb-api through `VULNESIS_API_URL`.
