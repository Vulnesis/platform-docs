---
title: "Bitnami vulnerability database"
nav: "Bitnami"
description: "Imports Bitnami's OSV advisories, which map upstream CVEs to the Bitnami-packaged components and versions in its container images and Helm charts."
order: 211
group: "Ecosystem advisory databases"
sources: ["processors.json@de8b4e39", "https://github.com/bitnami/vulndb"]
checked: ["vdb-manager@de8b4e39", "vdb-api@eb3f16f"]
updated: "16 Dec 2026"
recommendedSchedule: "30 5 * * *"
rawEndpoint: "none"
---
This processor imports Bitnami's `BIT-*` advisories, which state which Bitnami-packaged component versions a CVE affects and which version fixes it, a boundary the CVE record itself does not carry.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `bitnami-git-processor` |
| Image | `go-processors:bitnami-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `30 5 * * *` UTC, daily at 05:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | `AI_GATEWAY_TOKEN` |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `de8b4e39a968`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Bitnami (Broadcom) publishes OSV JSON advisories in the `bitnami/vulndb` git repository, one `BIT-<component>-<year>-<n>` file per component and vulnerability, for the software it packages in its container images and Helm charts. The repository is updated most days and holds several thousand advisories, most carrying a CVSS vector.

The scratch volume is the work directory: the first run starts from the repository built into the image and then pulls from `github.com`, and later runs pull. With AI enrichment configured, it also calls your `AI_GATEWAY_URL` host.

## Licence and passthrough

The Vulnesis licensing appendix lists Bitnami advisories under Apache 2.0; keep the attribution and licence notice if you redistribute. Fields are served as published, tagged with source `bitnami`. Vulnesis-derived: a CVSS v4.0 vector inferred from the description text, and, when AI is configured, inferred CWEs, ATT&CK techniques, affected functions and tree-sitter queries.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| First CVE in `aliases`, else `id` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `id` (`BIT-...`), `aliases` | `aliases` | `/v2/vuln/{identifier}`, `/v2/search/vulns` |
| `summary`, `details` | `descriptions` | `/v2/vuln/{identifier}` |
| `published`, `modified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}/timeline` |
| `severity[].score` | `metrics` | `/v2/vuln/{identifier}` |
| `database_specific.cwe_ids` | `problemTypes` | `/v2/vuln/{identifier}/cwe-guidance` |
| `affected[].package.name` (ecosystem `Bitnami`) | `packageName`, `collectionURL` `https://bitnami.com` | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].events` `introduced`, `fixed`, `last_affected` | `versions` `version`, `lessThan`, `lessThanOrEqual` | `/v2/vuln/{identifier}/affected`, `/v2/vuln/{identifier}/fixes/registry` |
| `references` | `references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The record is keyed on the first CVE alias; the `BIT-` id is kept as an alias. Without a CVE alias the `BIT-` id is the primary id.
- Several `BIT-` files for one CVE (one per component) add their components to the same record.
- A range with no fix is stored as affected from its `introduced` version onward (`lessThan` `*`). `withdrawn` advisories get state `REJECTED`. Malicious-package records are skipped.
- With AI configured, each stored record goes through CWE and ATT&CK inference, affected-function extraction and tree-sitter query generation after its batch commits; with AI off, those fields stay empty.
- Ranges and packages are added or updated, never deleted.
- Shortcoming: component names are Bitnami's own (`wordpress`, `nginx`), not package-manager coordinates, so they match Bitnami images and charts, not the same software installed another way.
- Shortcoming: a Bitnami advisory restates an upstream CVE; the description often repeats the NVD text, so expect duplicate wording across sources for one CVE.

## API endpoints

- `/v2/vuln/{identifier}`: one record per source, this one with `x_dataSource` `bitnami` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected` (`ecosystem=bitnami`), `/fixes/registry`, `/timeline`, `/remediation-plan`.
- `/v2/broadcom/archives` and `/v2/broadcom/archive/{month}`: Bitnami advisories by month, alongside VMware and Tanzu, with Bitnami scores counted as vendor scores.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended `30 5 * * *`, the published schedule: the repository changes most days and a daily run keeps fixes current. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. An unchanged repository head exits early; otherwise unchanged files are skipped, and a run that hits its time limit or has file errors leaves the head unrecorded so the next run retries.

## Hardware

The published CPU and memory fit incremental runs. The first run stores the whole catalogue and may need several runs to finish within the time limit; each picks up where the last stopped. Scratch disk is the working copy. Database growth is several thousand records plus their affected ranges.

## Depends on and feeds

- Nothing must run first. Bitnami records add to CVE records that [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) provide.

## Use cases

- Check Bitnami images and Helm charts you run against the Bitnami fixed version, with `vulnesis vdb fixes` and `VULNESIS_API_URL` pointing at your vdb-api.
- Review Broadcom's monthly advisory output, Bitnami included, through `/v2/broadcom/archives`.
- Feed remediation plans with `vulnesis vdb remediation plan`.
