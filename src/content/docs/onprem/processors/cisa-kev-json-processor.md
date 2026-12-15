---
title: "CISA Known Exploited Vulnerabilities catalogue"
nav: "CISA KEV"
description: "Loads the CISA Known Exploited Vulnerabilities catalogue into the VDB as KEV entries with source CISA, required actions and due dates."
order: 701
group: "Known exploited and threat activity"
sources: ["processors.json@20b53560", "https://www.cisa.gov/known-exploited-vulnerabilities-catalog"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 */6 * * *"
rawEndpoint: "none"
---
`cisa-kev-json-processor` downloads the full CISA KEV catalogue on each run and stores one KEV entry per CVE under the source `CISA`. Every KEV-aware route and gate in your vdb-api depends on it.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cisa-kev-json-processor` |
| Image | `go-processors:cisa-kev-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 1 * * *` UTC, daily at 01:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The US Cybersecurity and Infrastructure Security Agency (CISA) publishes the [Known Exploited Vulnerabilities catalogue](https://www.cisa.gov/known-exploited-vulnerabilities-catalog): CVEs with reliable evidence of exploitation, each with a required action and a remediation due date for US federal agencies. It is a single JSON document (about 1,700 entries) that CISA changes a few times a week, usually on US working days. There is no delta feed. The processor reads it, without authentication, from `https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json`, so your egress allow-list needs `www.cisa.gov`. It clones nothing.

## Licence and passthrough

The catalogue is a US government work, which Vulnesis lists as public domain (17 U.S.C. § 105). CISA also publishes the same data in its `cisagov/kev-data` GitHub repository under CC0 1.0. Every field is served as CISA published it and tagged `source: "CISA"`. Vulnesis adds only the computed `overdue` and `daysUntilDue` fields. You can redistribute this data from your API without restriction, though attributing it to CISA is good practice.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cveID` | `cveId` (search), the identifier (per vulnerability) | `/v2/kev`, `/v2/vuln/{identifier}/kev` |
| `vendorProject`, `product` | `vendorProject`, `product` | both KEV routes |
| `vulnerabilityName` | `vulnerabilityName` | both KEV routes |
| `dateAdded` | `dateAdded` | both KEV routes |
| `dueDate` | `dueDate`, plus derived `overdue`, `daysUntilDue` | both KEV routes, `/v2/triage` (`sort=kev-due`) |
| `requiredAction` | `requiredAction` | both KEV routes, remediation plan deadline |
| `knownRansomwareCampaignUse` | `knownRansomwareCampaignUse` | both KEV routes |
| `cwes` | `cwes` | `/v2/vuln/{identifier}/kev` |
| `notes` | `notes` | `/v2/vuln/{identifier}/kev` |
| `shortDescription` | stored, not returned by the KEV routes | |

## Processing conditions and source shortcomings

- Freshness gate: a run first checks when the catalogue was last loaded and exits with no work if that was less than the stored window ago. On a new install the window is 24 hours.
- The whole catalogue is upserted on every run that passes the gate, in batches of 500. Each entry is keyed on CVE and source, so a re-run is safe. If one entry fails, only that entry is skipped, but the run then exits with an error.
- Entries without a `cveID` are not archived.
- Unparseable `dateAdded` or `dueDate` values fall back to the run time. CISA has not published such a date so far.
- Entries CISA removes from the catalogue are not deleted.
- The catalogue's `catalogVersion` and `dateReleased` are stored with each entry but not returned.
- Shortcoming: CISA's scope is US federal systems, so many exploited CVEs never appear, and due dates are a federal deadline, not a measure of risk. Use [VulnCheck KEV](/onprem/processors/vulncheck-kev-json-processor/) and [ENISA EU KEV](/onprem/processors/eukev-json-processor/) for wider coverage.
- Shortcoming: `vendorProject` and `product` are free text, not CPEs, so vendor and product filters on `/v2/kev` match text, not inventory.

## API endpoints

- `/v2/kev` with `source=CISA`, and in the default all-sources listing.
- `/v2/vuln/{identifier}/kev`: an `entries[]` item with `source: "CISA"`, plus `inKev` and `inCisaKev`.
- `/v2/vulnetix-kev` with `include=cisa` adds CISA rows. Without it, CVEs that CISA lists are left out of the Vulnetix catalogue.
- `/v2/triage`: `inKev`, `kevSource=CISA`, `sort=kev-due`.
- `/v2/vuln/{identifier}/remediation-plan`: a KEV deadline with `source: "cisa-kev"`.
- `/v2/exploits` (`inKev`) and the CLI's SCA enrichment KEV flags.

**Raw endpoint:** none. Each entry is archived to the object store as JSON, but the API does not serve it. `GET /v2/raw/sources` lists `cisa-kev` as a bundle archive, but no processor writes that archive.

## Scheduling

Recommended: `30 */6 * * *`. The published schedule is daily, and the freshness window is 24 hours, measured from the end of the previous run. The next daily start therefore falls inside the window and is skipped, so with the published schedule the catalogue refreshes only every second day. Running every six hours costs one database read on skipped runs and gives a refresh roughly once a day.

To change the schedule in a fork of onprem-k3s, edit it where your fork renders the processor CronJobs. onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only turns tasks off. In your own orchestration, set it in your scheduler. Runs never overlap: a run still in progress blocks the next.

## Hardware

The published CPU and memory are generous for a 1-2 MB document. Keep them as published. No scratch disk is needed beyond writable `/tmp`. Each run downloads about 1-2 MB and adds about 1,700 small KEV entries, growing slowly. First and later runs cost the same, because the whole catalogue is reloaded each time.

## Depends on and feeds

- No prerequisites: KEV entries are keyed by CVE id and do not need the CVE record to exist.
- Feeds [vulnetix-kev-processor](/onprem/processors/vulnetix-kev-processor/), which excludes CVEs that CISA or ENISA already list.
- Feeds [crowdsec-json-processor](/onprem/processors/crowdsec-json-processor/), which looks up KEV CVEs first, and [summary-processor](/onprem/processors/summary-processor/) (exploit trends).

## Use cases

- KEV checks during scans: `vulnesis scan` against your API (`VULNESIS_API_URL`) flags KEV-listed dependencies in SCA enrichment, and you can use those flags in build gates.
- `vulnesis vdb kev list`, `get`, `sources` and `download` for compliance reporting against federal due dates. In Vulnesis's hosted Resolve Platform, the same data drives KEV watch and the KEV download.
- `vulnesis triage` and remediation plans put a KEV deadline on findings.
