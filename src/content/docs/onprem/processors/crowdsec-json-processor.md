---
title: "CrowdSec honeypot sightings"
nav: "CrowdSec"
description: "Loads attacker IP sightings per CVE from CrowdSec's public feeds and its CTI API, with reputation, behaviours and ATT&CK techniques."
order: 705
group: "Known exploited and threat activity"
sources: ["processors.json@20b53560", "https://cti.api.crowdsec.net/v2/smoke/search"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 20 * * *"
rawEndpoint: "none"
---
This processor records which IP addresses CrowdSec's sensor network has seen exploiting each CVE, so your VDB can show in-the-wild activity, IOC pivots and evidence for the Vulnesis KEV catalogue.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `crowdsec-json-processor` |
| Image | `go-processors:crowdsec-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 20 * * *` UTC, daily at 20:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | `CROWDSEC_APIKEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[CrowdSec](https://www.crowdsec.net/) runs a crowd-sourced sensor and honeypot network. The processor reads two things:

- Two public CrowdSec free feeds at `feeds.crowdsec.net` (MISP event JSON, no key), where each attribute is an IP whose comment lists the CVEs it exploited, with reputation and first/last-seen tags.
- The CrowdSec CTI API (`cti.api.crowdsec.net`, JSON), queried per CVE for IPs seen in the last 30 days, with an API key.

Upstream changes continuously. The CTI free tier allows a small daily quota, so the processor queries at most 50 CVEs successfully per run. Outbound hosts: `feeds.crowdsec.net` and `cti.api.crowdsec.net`. No git clone.

## Licence and passthrough

CrowdSec data is not open data. The CTI API needs a CrowdSec account and an API key (`CROWDSEC_APIKEY`) issued under CrowdSec's own terms, and those terms govern use and redistribution; check the publisher's terms for your plan. Sighting fields are passed through as CrowdSec reports them, tagged `crowdsec`. The CVE linkage per IP and the filtering of attack details are Vulnesis processing. Do not redistribute API output containing CrowdSec sightings without confirming your CrowdSec terms allow it.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `ip` | `ip` | `/v2/vuln/{identifier}/iocs`, `/v2/iocs` |
| `as_name`, `as_num`, `reverse_dns` | `asName`, `asNum`, `reverseDns` | same |
| `location.country`, `city`, `latitude`, `longitude` | `country`, `city`, `lat`, `lon` | same |
| `reputation`, `confidence`, `background_noise_score` | `reputation`, `confidence`, `backgroundNoiseScore` | same |
| `behaviors[].name` | `behaviors` | same |
| `attack_details[].name` | `attackDetails` | same |
| `classifications` | `classifications` | same |
| `mitre_techniques[].name` | `mitreTechniques` | same |
| `history.first_seen`, `history.last_seen` | `firstSeen`, `lastSeen` | same |
| Per-CVE aggregate | `crowdSecSummary` (`uniqueIPs`, `totalSightings`, `isActive` ...) | `/v2/vuln/{identifier}/kev` |
| Feed attribute CVE list | sighting rows per CVE | same routes |

## Processing conditions and source shortcomings

- Only `CVE-` identifiers are queried. A CVE that is not yet in your VDB is skipped when it appears in a public feed.
- CTI queries go in priority order: CVEs in a KEV catalogue never queried, then exploit-linked CVEs, then CVEs published in the last 30 days, then 30 to 90 days, then all others newest first, and finally a re-check of the least recently queried CVE.
- A run stops after 50 successful CTI responses, three consecutive rate-limit responses (with a 60-second pause after each), or when no CVE is left.
- Attack details naming a different CVE are removed, so each sighting stays specific to its CVE.
- Sightings are keyed so that re-runs do not duplicate them. Feed failures do not stop the API phase.
- Opinion: a rate-limited or refused CTI query is recorded as if the CVE had been checked, so that CVE drops out of the new-CVE queue and only returns through the slow re-check cycle. With 50 queries a day, coverage of your catalogue grows by weeks and years, not hours. Expect most CVEs to have no CrowdSec data.

## API endpoints

- `/v2/vuln/{identifier}/iocs` and `/v2/iocs` (filters `country`, `asn`, `behavior`, `reputation`; `format=stix` or `csv`).
- `/v2/vuln/{identifier}/sightings` and `/v2/vuln/{identifier}/timeline` (`source` `crowdsec`).
- `/v2/exploits` with `source=crowdsec` and `/v2/exploits/{identifier}`.
- `/v2/vuln/{identifier}/kev` `crowdSecSummary`, and the exploitation signals in `/v2/vuln/{identifier}/remediation-plan`.

**Raw endpoint:** none: feed bodies and CTI responses are archived to the object store but not served by the API.

## Scheduling

Once a day, because the CTI quota is daily: more runs only meet rate limits and spend the quota on retries. The published schedule is right. To change it, edit the schedule where your onprem-k3s fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap. If you hold a paid CrowdSec plan with a larger quota, the 50-success cap still applies per run.

## Hardware

The published CPU and memory fit with room to spare. Most of the run is waiting on the API and rate-limit pauses. No scratch disk beyond `/tmp`. Network volume is small: two feed files and up to a few dozen API responses. Database growth is a few thousand sightings a day at most.

## Depends on and feeds

Needs CVE records first, for example [MITRE CVE](/onprem/processors/mitre-cve-json-processor/), and benefits from [CISA KEV](/onprem/processors/cisa-kev-json-processor/) for prioritisation. Feeds [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) (`crowdsec_sighting`).

## Use cases

- Block or hunt for IPs actively exploiting a CVE you are exposed to, exported as STIX or CSV.
- The CLI reads it with `vulnesis vdb iocs` and `vulnesis vdb sightings` when `VULNESIS_API_URL` points at your vdb-api.
- Sightings count toward Vulnesis KEV entries and the exploitation signals in remediation plans.
