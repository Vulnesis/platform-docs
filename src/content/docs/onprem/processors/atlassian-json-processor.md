---
title: "Atlassian Vulnerability Transparency API"
nav: "Atlassian"
description: "Loads Atlassian's published CVEs for Jira, Confluence, Bitbucket, Bamboo and other products from its Vulnerability Transparency API, with CRIT records."
order: 504
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://api.atlassian.com/vuln-transparency/v1/products"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
`atlassian-json-processor` reads Atlassian's Vulnerability Transparency API and stores one record per CVE with Atlassian's summary, score, public tracking ticket and the list of Atlassian products the CVE affects.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `atlassian-json-processor` |
| Image | `go-processors:atlassian-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 6 * * *` UTC, daily at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Atlassian is a CVE Numbering Authority and publishes its vulnerability data through an unauthenticated JSON API at [api.atlassian.com](https://api.atlassian.com/vuln-transparency/v1/products). The processor reads the single `/v1/products` document, which holds two maps: `cve_metadata` keyed by CVE id, and `products`, mapping each product to versions and the CVEs in them. (The documented `/v1/cves` endpoint answers with an empty body, so it is not used.) Atlassian publishes a monthly security bulletin plus occasional critical advisories; the document changes a few times a month.

Outbound host: `api.atlassian.com` (HTTPS). One request per run. Nothing is cloned.

## Licence and passthrough

The API is public and needs no key, but Atlassian states no redistribution licence for it and the source is not listed in the Vulnesis licensing appendix: Atlassian's developer and website terms apply, so check the publisher's terms. Records are stored as published and tagged with the source `atlassian`. The severity band is derived by the processor from Atlassian's numeric score; nothing else is Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cve_metadata` key | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `cve_summary` (truncated to 500 characters) | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `cve_description` (else `cve_summary`) | `descriptions` | `/v2/vuln/{identifier}/advisories` |
| `cve_publish_date` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `cve_severity`, CVSS vector quoted in `cve_description` | `metrics` (`baseScore`, `baseSeverity`, `vectorString`) | `/v2/vuln/{identifier}` |
| `products` keys whose versions list the CVE | `vendor` (`Atlassian`), `product` | `/v2/vuln/{identifier}/affected` |
| `atl_tracking_url` | `references` (type issue) | `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- An empty response, or one without `cve_metadata`, fails the run rather than reporting success with nothing ingested.
- The payload has no vector field; the vector is recovered from the description text where Atlassian quotes it ("with a CVSS Vector of CVSS:3.1/...").
- Each record is hashed; unchanged records are skipped, so a daily run usually writes only new or edited CVEs.
- No CVSS score is derived from the description by Vulnesis for this source, because Atlassian supplies one.
- With `--emit-crit=true` (set in the published command), each CVE is matched to Atlassian products (Jira, Confluence, Bitbucket, Bamboo, Crowd, Fisheye) and a CRIT record is published; records with no match are queued for [CRIT inference](/onprem/processors/crit-inference-processor/).
- Product versions are read only to find which products a CVE touches. The version strings and the per-version state Atlassian publishes are discarded, so affected rows name the product with no version range or fixed version. A product listed for a CVE under any state is recorded as affected.
- Opinion: the per-version view is the main value of this source over the CVE record, and it does not reach the API today. Use Atlassian's tracking ticket (in `references`) for the fixed versions.

## API endpoints

- `/v2/vuln/{identifier}`, `/v2/info/{identifier}`: per-source record `atlassian`.
- `/v2/vuln/{identifier}/affected`: Atlassian product rows without versions.
- `/v2/vuln/{identifier}/advisories`: description and tracking ticket link.
- `/v2/crit/lookup` and `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `atlassian`.

**Raw endpoint:** none: each mapped record is archived to the object store as JSON but not served by the API.

## Scheduling

Recommended: `0 6 * * *` (daily, 06:00 UTC), the published schedule. One request a day catches out-of-band critical advisories within a day, and unchanged records are skipped, so running more often costs little but gains little.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap. A run that reaches its time limit stops; the remaining records are picked up next run because skipping is per record.

## Hardware

The published CPU and memory fit: the document is a few megabytes. No scratch disk beyond writable `/tmp`. The first run stores one record per CVE in the document (hundreds); later runs add a few a month.

## Depends on and feeds

No prerequisites. CRIT publication uses the canonical CVE publication date when [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) has loaded it. Unmatched records feed [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Check whether a CVE affects your Jira, Confluence or Bitbucket Data Center deployment, and follow Atlassian's tracking ticket, with `vulnesis vdb vuln` or `vulnesis vdb advisories` against your vdb-api (`VULNESIS_API_URL`).
- Query CRIT records for Atlassian products through `/v2/crit/lookup`.
