---
title: "ENISA EU Known Exploited Vulnerabilities catalogue"
nav: "ENISA EU KEV"
description: "Loads ENISA's EU Known Exploited Vulnerabilities list into the VDB as KEV entries with source enisa, alongside the CISA catalogue."
order: 702
group: "Known exploited and threat activity"
sources: ["processors.json@20b53560", "https://github.com/enisaeu/CNW"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 */6 * * *"
rawEndpoint: "none"
---
`eukev-json-processor` loads the European Union Agency for Cybersecurity (ENISA) list of known exploited vulnerabilities into the shared KEV store under the source `enisa`. It adds CVEs exploited against EU targets that CISA does not list.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `eukev-json-processor` |
| Image | `go-processors:eukev-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 8 * * *` UTC, daily at 08:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

ENISA publishes its EU KEV list as one flat JSON array in its [CNW repository on GitHub](https://github.com/enisaeu/CNW). The list is much shorter than the CISA catalogue, and ENISA updates it irregularly. The processor reads `https://raw.githubusercontent.com/enisaeu/CNW/refs/heads/main/eukev/eukev.json` without authentication, so your egress allow-list needs `raw.githubusercontent.com`. It does not clone the repository.

## Licence and passthrough

Vulnesis lists ENISA EU KEV under CC-BY 4.0. Check the repository's own licence file before you rely on that. Field values are served as ENISA published them and tagged `source: "enisa"`, but several are placed in CISA-shaped fields with different meanings (see below). `overdue` and `daysUntilDue` are computed by Vulnesis. If you redistribute API output, attribute ENISA.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cveID` | `cveId`, the identifier | `/v2/kev`, `/v2/vuln/{identifier}/kev` |
| `vendorProject`, `product`, `vulnerabilityName` | same names | both KEV routes |
| `dateReported` | `dateAdded` and `dueDate` | both KEV routes |
| `patchedSince` | `requiredAction` (or "Apply vendor patch when available" when empty) | both KEV routes |
| `threatActorsExploiting` | `knownRansomwareCampaignUse` | both KEV routes |
| `notes`, `exploitationType` | `notes` (joined, "Exploitation type: ...") | `/v2/vuln/{identifier}/kev` |
| `cwes` | `cwes` | `/v2/vuln/{identifier}/kev` |
| `shortDescription` | stored, not returned by the KEV routes | |

## Processing conditions and source shortcomings

- Freshness gate: a run exits with no work if the last load finished less than the stored window ago. On a new install the window is 24 hours.
- Each run upserts the whole list, keyed on CVE and source. Entries with no `cveID` are skipped.
- ENISA's `-` placeholder and blank values become empty. A list or a string is accepted for `exploitationType`, `threatActorsExploiting` and `cwes`.
- Dates are read as year-first (`2026/07/10`, `2026-07-10`) before day-first forms. An empty, `-` or `TBC` date keeps the stored date. On first insert it falls back to the run time.
- `euvdID` and `originSource` are read but not stored, so the entry does not link to the EUVD record.
- Entries ENISA removes are not deleted.
- Shortcoming: ENISA publishes no remediation deadline, so `dueDate` equals the report date. `/v2/vuln/{identifier}/kev` therefore shows every ENISA entry as `overdue: true` with a negative `daysUntilDue`, and `/v2/triage` `sort=kev-due` ranks them as long overdue. Do not read these as compliance deadlines.
- Shortcoming: `knownRansomwareCampaignUse` holds threat-actor names for ENISA rows, not CISA's `Known` or `Unknown`, so filters that expect those two values miss these rows.

## API endpoints

- `/v2/kev` with `source=enisa`, and in the default listing.
- `/v2/vuln/{identifier}/kev`: an `entries[]` item with `source: "enisa"`. The remediation plan's `inCisaKev` also turns true for an ENISA-only CVE.
- `/v2/vulnetix-kev` with `include=enisa` adds the ENISA rows. CVEs that ENISA lists are left out of the Vulnetix catalogue itself.
- `/v2/triage`: `inKev`, `kevSource=enisa`.
- The CLI's SCA enrichment KEV flags.

**Raw endpoint:** none. Each entry is archived to the object store, but the API does not serve it.

## Scheduling

Recommended: `30 */6 * * *`. The published schedule is daily, and because the 24-hour freshness window is measured from the end of the previous run, every second daily run is skipped. With a six-hourly schedule, skipped runs cost one database read and the list refreshes about once a day, which is enough for an irregular list.

To change the schedule in a fork of onprem-k3s, edit it where your fork renders the processor CronJobs. onprem-k3s has no per-task schedule, and `PROCESSORS_DISABLED` only turns tasks off. In your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published resources are far more than needed for a JSON file of well under a megabyte. Keep them. Only writable `/tmp` is needed. The list adds tens to low hundreds of small entries, and every run costs the same.

## Depends on and feeds

- No prerequisites.
- Feeds [vulnetix-kev-processor](/onprem/processors/vulnetix-kev-processor/), which drops CVEs that ENISA or CISA list.
- Feeds [summary-processor](/onprem/processors/summary-processor/) (exploit trends) and [crowdsec-json-processor](/onprem/processors/crowdsec-json-processor/).
- Runs alongside [CISA KEV](/onprem/processors/cisa-kev-json-processor/) and [VulnCheck KEV](/onprem/processors/vulncheck-kev-json-processor/).

## Use cases

- EU-relevant exploitation signal for NIS2-scoped estates: `vulnesis vdb kev list` with the `enisa` source, or `vulnesis scan` KEV flags against your API (`VULNESIS_API_URL`).
- Add ENISA-only CVEs to a Vulnetix KEV export with `vulnesis vdb kev download`. In Vulnesis's hosted Resolve Platform, the same data appears in the KEV download.
