---
title: "Snyk disclosed vulnerabilities"
nav: "Snyk"
description: "Imports the vulnerabilities Snyk lists as disclosed on security.snyk.io, keyed on SNYK ids, with package, version ranges, CVSS, CWE and aliases."
order: 114
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://security.snyk.io/disclosed-vulnerabilities"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 4 * * *"
rawEndpoint: "none"
---
`snyk-fetch-processor` reads the public Snyk vulnerability pages for Snyk's disclosed vulnerabilities and stores each one under its `SNYK-` id, with the package it affects, version ranges, CVSS, CWE and CVE or GHSA aliases. Records Snyk marks as malicious packages also go through threat-actor attribution.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `snyk-fetch-processor` |
| Image | `go-processors:snyk-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 4 * * SAT` UTC, weekly on Saturday at 04:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 120 min expected; stopped after 480 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Snyk publishes its research disclosures at [security.snyk.io/disclosed-vulnerabilities](https://security.snyk.io/disclosed-vulnerabilities), roughly newest first, ten per listing page, and one HTML page per vulnerability with the record embedded as page data. The corpus is a few thousand records and grows by a handful a week. There is no feed or API, so the processor reads the HTML.

Outbound hosts: `security.snyk.io`. The malware attribution pass after each run also calls package registries (`registry.npmjs.org`, `pypi.org`, `rubygems.org`, `crates.io`, `api.nuget.org`, `repo.packagist.org`), `github.com`, `gitlab.com`, `bitbucket.org` and `hub.docker.com`. Without a GitHub credential (none is given to this task) GitHub lookups are limited to 60 an hour.

## Licence and passthrough

The pages are subject to Snyk's website terms; the [licensing appendix](/vdb-api/sources/licensing/) lists Snyk under "commercial or membership required". Check Snyk's terms before enabling this processor or redistributing its records. Records are served as-is, tagged with source `snyk`; threat-actor attributions and the Vulnesis enrichment container are Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description` | `containers.cna.descriptions[]`; URLs in it become `references[]` | `/v2/vuln/{identifier}` |
| `publicationTime` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| `disclosureTime` | `cveMetadata.dateUpdated` | `/v2/vuln/{identifier}` |
| `CVSSv3` (v3.1 or v4.0 vector), `cvssScore`, `severity` | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `CWE-` strings | `containers.cna.problemTypes[]` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/cwe-guidance` |
| `packageName`, `packageManager` | `packageName`, `collectionURL` | `/v2/vuln/{identifier}/affected` |
| version range strings | `versions[]` | `/v2/vuln/{identifier}/affected` |
| `CVE-` and `GHSA-` strings | aliases | `/v2/info/{identifier}`, `/v2/inputs/resolve` |
| `malicious`, or title "Malicious Package" | malicious flag, threat actors | `/v2/malware/{ecosystem}/{package}`, `/v2/vuln/{identifier}/threat-actors` |

## Processing conditions and source shortcomings

- Every run reads the whole listing, about 360 pages of 10, because the listing is not strictly newest first. Records not yet stored are fetched first, in listing order, pausing 0.6 to 0.9 seconds between detail pages. Stored records not read for 30 days come next, longest ago first, up to 500 a run, so Snyk's later edits (new CVE, changed ranges) are picked up in about seven weekly runs.
- A run that ends at the soft deadline with records missing reports `task.truncated` with a `remaining` count, and the next run continues with them. A record that fails stays missing and is tried again on every run. A listing page that fails is passed over, three in a row end the walk, and a run that reads no identifiers at all reports `task.errored`.
- A run that finds the previous run still active (a lock refreshed every 5 minutes) exits without work.
- After ingest, malicious records not yet attributed go through threat-actor attribution. Set `MALWARE_ACTORS=false` to turn this off; `MALWARE_ACTOR_BATCH` sets the batch size (default 150).
- No AI enrichment runs for this source.
- Aliases, CWE ids, vectors and version ranges are taken from every matching string in the page data, not from named fields, so a page that mentions another vulnerability can add an alias or range that does not belong to the record.
- `disclosureTime` is stored as the update date, and `exploitMaturity` is read but not stored.

## API endpoints

- `/v2/vuln/{identifier}` with a `SNYK-` id returns the record; the Vulnesis container carries `x_dataSource` `snyk`.
- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/affected-packages` carry the package and ranges.
- Malicious records appear in `/v2/malware/{ecosystem}/{package}` and `/v2/vuln/{identifier}/threat-actors`.

**Raw endpoint:** none: this processor does not archive the pages it reads.

## Scheduling

Recommended `0 4 * * *` (UTC), daily instead of the published weekly schedule: a run with nothing new reads the listing, about 360 requests, and up to 500 stored records due for a fresh read. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit. Scratch disk use is negligible. The first run fetches every disclosed record, a few thousand pages, and takes most of the expected duration; later runs read the listing and up to 500 detail pages. Database growth is a few thousand records.

## Depends on and feeds

No prerequisites. Its aliases link to [GHSA](/onprem/processors/ghsa-git-processor/) and [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) records.

## Use cases

- Look up Snyk research findings by `SNYK-` id with `vulnesis vdb vuln`, with your vdb-api set in `VULNESIS_API_URL`.
- Malicious-package records add to the malware answer that `vulnesis scan` requests through `cli.sca`, which can fail a build with `--block-malware`.
