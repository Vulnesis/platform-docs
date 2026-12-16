---
title: "Drupal security advisories"
nav: "Drupal"
description: "Imports Drupal Security Team advisories for core and contributed modules in OSV format, keyed to the Composer packages that ship the fix."
order: 210
group: "Ecosystem advisory databases"
sources: ["processors.json@de8b4e39", "https://github.com/DrupalSecurityTeam/drupal-advisory-database"]
checked: ["vdb-manager@de8b4e39", "vdb-api@eb3f16f"]
updated: "16 Dec 2026"
recommendedSchedule: "0 4 * * *"
rawEndpoint: "none"
---
This processor imports the Drupal Security Team's advisories for Drupal core and contributed modules, so a Drupal site's `composer.lock` can be matched against a Drupal advisory on the day it is published, including the many that never get a CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `drupal-git-processor` |
| Image | `go-processors:drupal-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 4 * * TUE` UTC, weekly on Tuesday at 04:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | `AI_GATEWAY_TOKEN` |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `de8b4e39a968`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Drupal Security Team publishes its advisories as OSV JSON in the `drupal-advisory-database` git repository, one `DRUPAL-*` file per advisory, with Packagist package names (`drupal/...`). Drupal releases security advisories on Wednesdays as a rule, several most weeks across contributed modules.

The scratch volume is the work directory: the first run starts from the repository built into the image and then pulls from `github.com`, and later runs pull. With AI enrichment configured, it also calls your `AI_GATEWAY_URL` host.

## Licence and passthrough

The advisory text is the Drupal Security Team's; the Vulnesis licensing appendix does not list a licence for this repository, so check the publisher's terms before redistributing. Fields are served as published, tagged with source `drupal`. Vulnesis-derived: a CVSS v4.0 vector inferred from the description text, and, when AI is configured, inferred CWEs, ATT&CK techniques, affected functions and tree-sitter queries. If you redistribute API output, attribute the Drupal Security Team and treat the derived fields as yours.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id`, or first CVE in `aliases` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `aliases`, `related`, `upstream` | `aliases` | `/v2/vuln/{identifier}`, `/v2/search/vulns` |
| `summary`, `details` | `descriptions` | `/v2/vuln/{identifier}` |
| `published`, `modified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}/timeline` |
| `database_specific.cwe_ids` | `problemTypes` | `/v2/vuln/{identifier}/cwe-guidance` |
| `affected[].package.name` (Packagist) | `packageName`, `ecosystem` | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].events` `introduced`, `fixed`, `last_affected` | `versions` `version`, `lessThan`, `lessThanOrEqual` | `/v2/vuln/{identifier}/affected`, `/v2/vuln/{identifier}/fixes/registry` |
| `references` | `references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The record is keyed on the first CVE alias when there is one, otherwise on the Drupal id, so CVE-numbered advisories merge with other sources' records for that CVE.
- A range with no fix event is stored as affected from its `introduced` version onward (`lessThan` `*`).
- A `withdrawn` advisory is stored with state `REJECTED`.
- Records that look like malicious-package advisories are skipped.
- With AI configured, each stored record goes through CWE and ATT&CK inference, affected-function extraction and tree-sitter query generation after its batch commits; with AI off, those fields stay empty.
- Ranges and packages are added or updated, never deleted: a package or range that upstream later removes stays in your VDB.
- Shortcoming: upstream carries no CVSS vectors, so the only score on Drupal-only advisories is the Vulnesis-derived v4.0 vector.
- Shortcoming: CVEs are often assigned weeks after the advisory. Until then the record lives under its Drupal id, and when a CVE alias is added a new record keyed on the CVE appears; the Drupal-keyed record is not removed.

## API endpoints

- `/v2/vuln/{identifier}`: one record per source, this one with `x_dataSource` `drupal` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected`, `/fixes/registry` (Packagist), `/timeline`, `/cwe-guidance`, `/attack-techniques`, `/remediation-plan`.
- `/v2/identifiers` with prefix `DRUPAL-`.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended `0 4 * * *`. The published schedule runs weekly on Tuesday, the day before Drupal's usual release day, so a Wednesday advisory waits six days. Daily costs a pull and an early exit when the repository head has not changed. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. When the head has changed, unchanged files are skipped; a run that hits its time limit or has file errors leaves the head unrecorded so the next run retries.

## Hardware

The published CPU and memory fit. Scratch is the working copy, tens of MB at most. The first run stores the whole catalogue; later runs store only changed files. With AI on, the run also waits on the gateway, which can lengthen it.

## Depends on and feeds

- Nothing must run first.
- [Packagist](/onprem/processors/packagist-json-processor/) provides the package versions that fixed-version and Safe Harbour lookups compare against.

## Use cases

- Scan Drupal sites' Composer dependencies with `vulnesis scan`, with `VULNESIS_API_URL` pointing at your vdb-api.
- Get the fixed module version with `vulnesis vdb fixes` or a plan with `vulnesis vdb remediation plan`.
- In Vulnesis's hosted Resolve Platform, the same records feed finding fix panels and the Remediation Planner.
