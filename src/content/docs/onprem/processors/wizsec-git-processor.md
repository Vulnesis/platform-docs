---
title: "Open Cloud Vulnerability Database (Wiz open-cvdb)"
nav: "Open cloud vulns"
description: "Imports cloud provider vulnerabilities from Wiz's open-cvdb repository as CLOUD-YYYY-NNNN records with platforms, services and CVE aliases."
order: 116
group: "Vulnerability records"
sources: ["processors.json@20b53560", "https://github.com/wiz-sec/open-cvdb"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 3 * * THU"
rawEndpoint: "none"
---
`wizsec-git-processor` imports the Open Cloud Vulnerability Database, a community list of security issues in cloud provider services (AWS, Azure, GCP and others) that mostly have no CVE. Each advisory becomes a record under an identifier this processor mints, `CLOUD-YYYY-NNNN`, and is offered to the CRIT pipeline.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `wizsec-git-processor` |
| Image | `go-processors:wizsec-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 3 * * THU` UTC, weekly on Thursday at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Wiz maintains the database as YAML files in the [wiz-sec/open-cvdb](https://github.com/wiz-sec/open-cvdb) GitHub repository, published at [cloudvulndb.org](https://www.cloudvulndb.org). It holds about 280 advisories and gains a few a month. Each file has a title, slug, affected platforms and services, severity, CVE ids where they exist, summary, remediation, detection notes and references.

Each run makes a shallow clone into its scratch `/data` directory. The image also carries a copy, but a scratch volume mounted on `/data` hides it, so expect a clone every run. Outbound host: `github.com`.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists the Open Cloud Vulnerability DB as CC-BY 4.0: redistribution is allowed with attribution to the project. Records are served tagged with source `opencloud`; the `CLOUD-` identifiers, the description-derived Vulnesis score and CRIT records are Vulnesis-derived. If you redistribute API output, attribute the Open Cloud Vulnerability Database.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `slug` (looked up or minted) | `cveMetadata.cveId` (`CLOUD-YYYY-NNNN`) | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `summary`, `manualRemediation`, `detectionMethods` | `containers.cna.descriptions[]` (prefixed "Remediation:", "Detection:") | `/v2/vuln/{identifier}` |
| `publishedAt` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| `affectedPlatforms[]` | `vendor` (for example `AWS`, `Azure`, `GCP`) | `/v2/vuln/{identifier}/affected` |
| `affectedServices[]` | `product` (joined), `cloudLocators` | `/v2/vuln/{identifier}/affected` |
| `references[]` and the cloudvulndb.org page | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| `cves[]` | aliases | `/v2/info/{identifier}`, `/v2/inputs/resolve` |

## Processing conditions and source shortcomings

- An advisory whose slug was seen before keeps its `CLOUD-` id; a new slug gets the next sequence number for its publication year. Ids are minted in your database, so they will not match the ids on Vulnesis's hosted service.
- An advisory with no parseable `publishedAt` is dated 1 January 1970.
- Files whose content hash is unchanged are skipped; an unchanged repository commit ends the run at once. The commit is recorded as processed only when the run had no errors.
- The task runs with `--emit-crit=true`. Advisories that name a provider, service and resource type are staged as CRIT candidates in the object store; this processor does not publish them itself. Others are offered to [crit-inference-processor](/onprem/processors/crit-inference-processor/).
- No AI enrichment runs in this processor. A Vulnesis CVSS v4 score is derived from the description text.
- Shortcoming: the advisory's own `severity` and `piercingIndexVector` are kept only in the stored raw record, not in `metrics`, so severity in the API comes from the derived score.
- Shortcoming: `affectedServices` are free text and versionless; matching is by provider and service, not version. Many entries are `Stub` or `Draft` (`entryStatus`), which is not filtered.

## API endpoints

- `/v2/vuln/{identifier}` with a `CLOUD-` id returns the record; the Vulnesis container carries `x_dataSource` `opencloud`.
- `/v2/vuln/{identifier}/affected` returns the platform and service with `cloudLocators`.
- `/v2/gcve` and `/v2/gcve/{year}/{month}` list the `GCVE-110-CLOUD-` issuances this processor records.
- `/v2/crit/lookup` serves CRIT records that reach publication.

**Raw endpoint:** none: advisory YAML files are archived to the object store but not served by the API.

## Scheduling

Recommended `0 3 * * THU` (UTC), the published weekly schedule, matches the repository's pace. An unchanged repository exits after the clone, so running more often costs little. In a fork of onprem-k3s, change it where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit. `/tmp` and `/data` must be writable; the clone is tens of megabytes. The first run stores about 280 records; later runs touch a handful.

## Depends on and feeds

No prerequisites. Aliases link to [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) records where a CVE exists. Feeds [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Track cloud provider issues that have no CVE with `vulnesis vdb vuln CLOUD-...` against your vdb-api (`VULNESIS_API_URL`).
- Map a cloud service to the issues that affect it with `vulnesis vdb affected` and `vulnesis vdb cloud-locators`.
