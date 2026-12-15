---
title: "Vulnesis KEV catalogue (derived)"
nav: "Vulnesis KEV"
description: "Builds the Vulnesis known-exploited catalogue from exploitation evidence already in your VDB, for CVEs not yet listed by CISA or ENISA."
order: 704
group: "Known exploited and threat activity"
sources: ["processors.json@20b53560"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 10 * * *"
rawEndpoint: "none"
---
This processor fetches nothing from the internet. It reads the exploitation evidence other processors have already loaded into your database and publishes the Vulnesis KEV catalogue: CVEs with evidence of exploitation in the wild that CISA KEV and ENISA EU KEV have not listed yet.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `vulnetix-kev-processor` |
| Image | `go-processors:vulnetix-kev-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `30 10 * * *` UTC, daily at 10:30 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

There is no upstream publisher. The inputs are sightings, exploitation assertions, detection rules and exploit templates written by other processors in your deployment (listed under "Depends on and feeds"), plus CVSS scores and affected-version data. The processor needs no outbound network access and no credentials of its own. The catalogue's content depends entirely on which of those processors you run.

## Licence and passthrough

The catalogue is Vulnesis-derived content: the qualifying rule, the `reasons` labels, the `dueDate` and the `requiredAction` text are computed by Vulnesis, not passed through. Vendor, product and description fields are copied from other sources (Shadowserver, CVE records) whose own terms apply. If you redistribute `/v2/vulnetix-kev` output, treat it as covered by your Vulnesis licence, and remember that the Shadowserver fields it reuses carry Shadowserver's no-redistribution terms.

## Data mapping

| Evidence (from other processors) | API field | Route |
|---|---|---|
| Candidate CVE | `cveId` | `/v2/vulnetix-kev`, `/v2/kev`, `/v2/vuln/{identifier}/kev` |
| Shadowserver vendor/product, else CVE record vendor/product, else `unknown` | `vendorProject`, `product` | same |
| Best available title across CVE, CNA and vendor records | `vulnerabilityName` | same |
| Longest English CVE description | `shortDescription` | same |
| Earliest date across the qualifying sightings and assertions | `dateAdded` | same |
| `dateAdded` plus 2 days when a Snort rule exists, else plus 5 business days | `dueDate`, `daysUntilDue`, `overdue` | same |
| Fix availability and rule availability | `requiredAction` | same |
| Shadowserver `knownRansomwareCampaignUse` | `knownRansomwareCampaignUse` | same |
| Evidence labels (`crowdsec_sighting`, `shadowserver_surge`, `zero_day_itw`, `snort_rule` ...) | `reasons`, `lastEvaluatedAt` | `/v2/vulnetix-kev` |

## Processing conditions and source shortcomings

- A CVE already in CISA KEV or ENISA EU KEV never qualifies. VulnCheck KEV does not exclude a CVE.
- A CVE qualifies on a direct assertion (Microsoft exploited flag, Project Zero 0-day in the wild, a curated in-the-wild report, a demonstrated exploit, affirmative ransomware use, or Shadowserver averaging 50 or more hosts over 30 days), or on a gated sensor sighting plus a weaponisation artefact, or on two distinct sensor networks agreeing.
- Sensor gates: CrowdSec needs at least 3 distinct IPs, background noise of 5 or less, no false-positive reports and a sighting within 90 days; Shadowserver needs a 30-day average of 5 or a surge (doubling, at least 10 new and 10 current hosts). Shadowserver sustained and surge count as one network, as do the two CIRCL sighting types.
- Exploits, rules and templates alone never qualify a CVE. `critical_cvss` appears in `reasons` for context only and admits nothing.
- After a complete run, entries that no longer qualify are removed. The removal is refused if the run was cut short, a write failed, or it would drop more than half the catalogue, which protects against a missing input processor emptying the list.
- Once CISA or ENISA lists a CVE, the API stops serving the Vulnesis entry for it.
- Opinion: the catalogue is only as broad as the evidence processors you run. Without CrowdSec, Shadowserver or CIRCL most sensor paths are empty and the list will be short. `reasons` labels all evidence present, not the rule that admitted the CVE, so do not present it as "why listed".

## API endpoints

- `/v2/vulnetix-kev`: the catalogue, filterable by `reason`, as JSON or CSV, optionally with CISA and ENISA appended.
- `/v2/kev` with `source=vulnetix`, and `/v2/vuln/{identifier}/kev` `entries`.
- `/v2/triage` with `kevSource=vulnetix`.

**Raw endpoint:** none: the processor derives records from your database and archives nothing.

## Scheduling

Daily is right: the inputs change daily and due dates are counted in days. The published schedule is already suitable; run it after the sensor and rule processors of the day. A run within 23 hours of the last completed run exits early, so extra runs cost almost nothing. To change it, edit the schedule where your onprem-k3s fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap. A run that hits its time limit saves its position and leaves existing entries untouched.

## Hardware

The published CPU and memory fit. Nearly all run time is one large read query, so database performance, not container size, decides duration; give the read replica headroom if you use one. No scratch disk or network volume. Database growth is small: a few thousand catalogue entries.

## Depends on and feeds

Needs, before it runs: [CrowdSec](/onprem/processors/crowdsec-json-processor/), [Shadowserver](/onprem/processors/shadowserver-dashboard-processor/), [Project Zero 0-day sheet](/onprem/processors/gpz-0day-itw-gsheet-processor/), [CIRCL](/onprem/processors/circl-json-processor/), [MSRC](/onprem/processors/msrc-csaf-processor/), [Snort community](/onprem/processors/community-snort-processor/), [Emerging Threats](/onprem/processors/emergingthreats-snort-processor/), [YARA](/onprem/processors/github-yara-fetch-processor/), [Nuclei](/onprem/processors/enrich-nuclei-fetch/), [NSE](/onprem/processors/enrich-nse-fetch/), and the authority lists [CISA KEV](/onprem/processors/cisa-kev-json-processor/) and [EU KEV](/onprem/processors/eukev-json-processor/).

## Use cases

- Prioritise CVEs with real exploitation evidence before an authority catalogue lists them.
- The CLI reads it through `vulnesis vdb kev list`, `get`, `sources`, `reasons` and `download`, and `vulnesis triage`, with `VULNESIS_API_URL` pointing at your vdb-api.