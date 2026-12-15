---
title: "OpenSourceMalware.com threats"
nav: "OpenSourceMalware"
description: "Fetches the latest malicious package and repository reports from the OpenSourceMalware.com API, with indicators of compromise and threat actors."
order: 711
group: "Known exploited and threat activity"
sources: ["processors.json@20b53560", "https://opensourcemalware.com"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "15 */2 * * *"
rawEndpoint: "none"
---
`osm-json-processor` pulls the newest community malware reports from OpenSourceMalware.com and records each one as a malicious-package advisory with an `OSM-YYYY-N` id, its indicators of compromise and, where it can resolve one, the author behind it.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `osm-json-processor` |
| Image | `go-processors:osm-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 9 * * *` UTC, daily at 09:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | `OSM_API_TOKEN` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[OpenSourceMalware.com](https://opensourcemalware.com) publishes community-submitted reports of malicious packages, extensions, repositories and container images through a JSON API. New reports arrive continuously. The processor asks for the latest 100 threats in each of 13 categories: npm, pypi, crates, nuget, maven, go, packagist, rubygems, vscode, openvsx, repositories, github and dockerhub.

Outbound hosts: `api.opensourcemalware.com`, plus `api.github.com`, the package registries and Docker Hub for the threat-actor pass. A bearer token is required (`OSM_API_TOKEN`); onprem-k3s applies the task suspended until it is set.

## Licence and passthrough

The API needs an account and token, and its use is governed by OpenSourceMalware.com's terms; no redistribution licence is stated for the data. Check the publisher's terms. Report text, package, registry and version are served as-is, tagged with source `osm`. Vulnesis-derived fields are the `OSM-` id, the CVSS vector inferred from the severity level, `CWE-506`, the threat-actor attribution and the impersonation-trap repository. If you redistribute API output, you need OpenSourceMalware.com's agreement for their report content.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` (threat UUID) | `containers.cna.references` (link to the report page) | `/v2/vuln/{identifier}` |
| `package_name`, `registry`, `version_info` | `containers.cna.affected` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/affected` |
| `threat_description`, `payload_description` | `containers.cna.descriptions`; `advisories[].title` | `/v2/vuln/{identifier}`; `/v2/malware/{ecosystem}/{package}` |
| `severity_level` | `containers.cna.metrics` (CVSS 3.1 vector) | `/v2/vuln/{identifier}` |
| `osv_advisory_url` | alias to the `MAL-` id; `containers.cna.references` | `/v2/vuln/{identifier}` |
| `ghsa_advisory_url` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `first_seen`, `updated_at` | `cveMetadata.datePublished`, `cveMetadata.dateUpdated` | `/v2/vuln/{identifier}` |
| indicators in the report | `iocs[]` (`iocType`, `value`) | `/v2/malware/{ecosystem}/{package}`, `/v2/vuln/{identifier}/threat-actors` |

## Processing conditions and source shortcomings

- Threats are de-duplicated by upstream id across categories. New threats get the next `OSM-<year>-<n>` id for the year of `first_seen`; already stored threats are rewritten only when `updated_at` moved.
- `severity_level` maps to a fixed CVSS 3.1 vector: `critical` scores 9.6, `high` 8.8, anything else (including `medium` and `low`) 5.4.
- Packages published by Vulnesis itself, and package versions cleared as false positives, are skipped before an id is minted.
- A run within an hour of the last successful run exits without fetching.
- After ingest, up to 150 unattributed threats per run go through threat-actor attribution. A compromised maintainer is recorded as the victim; a repository the package merely claims to be is kept as the impersonation trap, never as the actor.
- Opinion: each run sees only the latest 100 reports per category, with no paging. A burst of more than 100 reports in one category between runs is partly missed, so run frequency decides completeness.
- Opinion: severity has three effective levels, so the derived CVSS score says little beyond "malicious". `version_info` is free text and often names one version or none.

## API endpoints

- `/v2/vuln/{identifier}` with an `OSM-` id returns the per-source record with source `osm`.
- `/v2/malware/{ecosystem}/{package}` lists the advisory with `iocs`, `threatActors` and `impersonationTrap` (Pro and above).
- `/v2/vuln/{identifier}/threat-actors` returns actors, keys and indicators.
- `cli.sca` malware checks and `/v2/packages/enrichment` use the affected package versions.

**Raw endpoint:** none. Each upstream report is archived to the object store but not served by the API.

## Scheduling

Recommended: `15 */2 * * *`. Each run covers only the latest 100 reports per category, so running every two hours keeps bursts from slipping past. The published schedule (daily) can miss reports during busy periods. To change it in a fork of onprem-k3s, edit where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap, and a run within an hour of the last one exits at once, so running more often costs 13 API calls per run.

## Hardware

The published CPU and memory fit. Network volume is small (13 JSON responses plus attribution lookups). No scratch disk beyond a writable `/tmp`. Database growth is a few records a day, tens of thousands over time.

## Depends on and feeds

- No processor must run first.
- [enrich-malware-exposure-fetch](/onprem/processors/enrich-malware-exposure-fetch/) checks the registries for these package versions.
- [oss-malware-git-processor](/onprem/processors/oss-malware-git-processor/) supplies the `MAL-` advisories these reports alias.

## Use cases

- Fail builds that pull a reported package: `vulnesis scan --block-malware` with `VULNESIS_API_URL` set to your vdb-api.
- Feed `iocs[]` (domains, IPs, URLs) from `/v2/malware/{ecosystem}/{package}` into network blocklists.
- In Vulnesis's hosted Resolve Platform, the same data appears in Package Firewall package intel.
