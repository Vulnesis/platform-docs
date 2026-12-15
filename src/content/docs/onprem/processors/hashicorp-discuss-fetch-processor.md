---
title: "HashiCorp security bulletins (full archive)"
nav: "HashiCorp archive"
description: "Imports the full archive of HashiCorp security bulletins (HCSEC) from the HashiCorp Discuss forum, keyed on the HCSEC id with CVE aliases."
order: 516
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://discuss.hashicorp.com/c/security/52"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 5 * * FRI"
rawEndpoint: "none"
---
Imports every HashiCorp security bulletin ever posted, one record per `HCSEC-YYYY-NN` advisory, for Vault, Consul, Terraform, Nomad, Boundary, Packer and the other HashiCorp products.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `hashicorp-discuss-fetch-processor` |
| Image | `go-processors:hashicorp-discuss-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 5 * * FRI` UTC, weekly on Friday at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

HashiCorp (an IBM company) posts its security bulletins in the Security category of its Discourse forum. The processor pages the category through the Discourse JSON API (30 topics a page, about 200 topics in all) and fetches each topic's raw post text with four workers and a short pause between requests. HashiCorp publishes one or two bulletins a month.

Outbound host: `discuss.hashicorp.com`. Nothing is cloned.

This is the archive companion to [HashiCorp HCSEC RSS](/onprem/processors/hashicorp-hcsec-rss-processor/), which reads only recent posts from the same category, keys them on the CVE and adds CRIT records. Running both gives two records for recent bulletins (sources `hashicorp-discuss` and `hashicorp`); pick one if you want a single record per bulletin.

## Licence and passthrough

The posts are HashiCorp content on its forum, under HashiCorp's website terms; no open licence is stated, so check those terms before redistributing the text. The post text is served as published (Markdown), tagged `hashicorp-discuss`. If you redistribute API output, attribute HashiCorp and keep the topic link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `HCSEC-YYYY-NN` in the topic `title` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `CVE-` ids in the post `raw` | `x_aliases` on the CVE record | `/v2/vuln/{identifier}` |
| Topic `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| Post `raw` | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| Topic permalink (`slug`, `id`) | `containers.cna.references` | `/v2/vuln/{identifier}` |
| Topic `created_at` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Topics without an `HCSEC-` id in the title (the category's about post, discussions) are skipped.
- Each topic's raw text is hashed; unchanged bulletins are not written again. Every run still fetches every topic, because the hash needs the text.
- A run within 24 hours of the last completed run exits without fetching.
- The HCSEC id stays the primary id because HashiCorp often bundles several CVEs in one bulletin. For the same reason no score is derived from the bulletin text.
- No CRIT records: the products are self-managed software, not cloud resources.
- Shortcoming: CVSS vectors, affected versions and fixed versions are prose in the post, not stored as structured data; the API shows no score or version range for this source.
- The product (from the topic tags) is recorded with the bulletin but no per-record route returns it today.
- Shortcoming: a meta-bulletin that links to sub-bulletins is imported as its own record with the union of their CVEs.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a CVE record lists the HCSEC id in `x_aliases`; the bulletin record carries `x_dataSource` `hashicorp-discuss`.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/) for the HCSEC id: the bulletin text and link.

**Raw endpoint:** none: bulletin payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `0 5 * * FRI` (UTC), the published schedule. One or two bulletins a month, and the HCSEC RSS processor covers recent ones daily, so weekly is enough here. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. Each real run fetches about 200 topics, so daily runs would multiply that traffic for little gain.

## Hardware

The published CPU and memory fit with room to spare. Network per run is about 200 small JSON requests, a few MB. Writable `/tmp` only; nothing in `/data`. Database growth: about 200 records on the first run, one or two a month after.

## Depends on and feeds

- CVE aliases connect to CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- Overlaps with [HashiCorp HCSEC RSS](/onprem/processors/hashicorp-hcsec-rss-processor/).

## Use cases

- From a Vault or Consul CVE, find the HashiCorp bulletin and its remediation text with `vulnesis vdb vuln` and `vulnesis vdb advisories`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Keep a complete local history of HashiCorp bulletins, including those older than the RSS feed's window.
