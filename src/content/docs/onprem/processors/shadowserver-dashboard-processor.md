---
title: "Shadowserver honeypot exploitation dashboard"
nav: "Shadowserver"
description: "Loads per-CVE honeypot exploitation counts, surges, ransomware flags and country and vendor rankings from the public Shadowserver dashboard."
order: 706
group: "Known exploited and threat activity"
sources: ["processors.json@20b53560", "https://dashboard.shadowserver.org/statistics/honeypot/vulnerability/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "5 */12 * * *"
rawEndpoint: "none"
---
This processor reads the Shadowserver Foundation's public honeypot dashboard and records how many hosts were seen exploiting each vulnerability, which gives your VDB a measure of active, broad exploitation.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `shadowserver-dashboard-processor` |
| Image | `go-processors:shadowserver-dashboard-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `5 */6 * * *` UTC, every 6 hours from 00:05 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | `SHADOWSERVER_PROXY_TOKEN`, `SHADOWSERVER_PROXY_URL` |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The [Shadowserver Foundation](https://dashboard.shadowserver.org/statistics/honeypot/vulnerability/) runs a global honeypot sensor network and tags attacks with the vulnerability exploited. Its public dashboard publishes daily rankings of the most exploited vulnerabilities, statistical spikes, daily time series, and per-country and per-vendor tables. The processor reads the dashboard's public HTML panels (no API, no account); the partner API is not used. The data is daily: each day's ranking covers the previous day. Volume is a few hundred tagged vulnerabilities per window.

Outbound host: `dashboard.shadowserver.org`. That host has been seen dropping traffic from some cloud provider ranges. If your egress is blocked, set the optional `SHADOWSERVER_PROXY_URL` and `SHADOWSERVER_PROXY_TOKEN` to a proxy you run; the processor uses it only when both are set, only over https, and sends the token in an `X-Vulnetix-Proxy-Token` header with the upstream URL in a `u` query parameter. Without them it goes direct. No git clone.

## Licence and passthrough

Shadowserver's terms restrict redistribution and resale of its data; read the Foundation's terms of use before exposing this data outside your organisation. Counts, vendor, product and ransomware flags are passed through as the dashboard shows them, tagged `shadowserver`. Vulnesis derives only the tag classification and the use of these counts in Vulnesis KEV and exploitation maturity. Treat API output carrying Shadowserver counts as internal unless your agreement with Shadowserver allows more.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Vulnerability tag (CVE, EDB, CNVD, MSB, ZDI) | identifier the counts attach to | `/v2/vuln/{identifier}/iocs` |
| 1d, 7d avg, 30d avg, 90d avg | `shadowserver.count1d`, `count7dAvg`, `count30dAvg`, `count90dAvg` | `/v2/vuln/{identifier}/iocs` |
| Per-country table | `shadowserver.topCountries` | same |
| Daily time series | `lane` `shadowserver` events with `count` | `/v2/vuln/{identifier}/sightings` |
| Vendor, Product | `vendorProject`, `product` (Vulnesis KEV entries) | `/v2/vulnetix-kev` |
| Ransomware column | `knownRansomwareCampaignUse` (Vulnesis KEV entries) | `/v2/vulnetix-kev` |
| Anomaly spikes | `shadowserver_surge` reason | `/v2/vulnetix-kev` |
| Popup detail: score, severity, classification | used for `critical_cvss` context | `/v2/vulnetix-kev` |

## Processing conditions and source shortcomings

- Each run fetches the top-exploited ranking, anomalies, a short time-series tail and the country and vendor tables over several windows (7 to 365 days) and statistics (unique IPs, connections).
- Detail popups are fetched for at most 75 vulnerabilities per run.
- Tags that are not CVEs (Exploit-DB, CNVD, Microsoft bulletin, ZDI ids, free text) are classified and kept; only CVE tags join to CVE records.
- Re-runs refresh the same day's counts instead of adding rows.
- A run skips itself when the previous completed run finished less than 6 hours earlier.
- Raw panel responses are archived to the object store; failed fetches are quarantined there.
- Opinion: the source is a scraped dashboard, not an API, so layout changes upstream can silently empty a panel. The ranking only shows the top vulnerabilities of each day; a CVE exploited at low volume never appears, so absence means "not in the top list", not "not exploited".

## API endpoints

- `/v2/vuln/{identifier}/iocs` `shadowserver` object (Pro and above).
- `/v2/vuln/{identifier}/sightings` lane `shadowserver`, and `/v2/vuln/{identifier}/timeline`.
- `/v2/exploits/{identifier}` sightings, and exploitation maturity used by `/v2/packages/safety-matrix` and remediation plans.
- `/v2/vulnetix-kev` and `/v2/kev` (`source=vulnetix`) through the reasons `shadowserver_sighting`, `shadowserver_surge` and `known_ransomware`.

**Raw endpoint:** none: dashboard responses are archived to the object store but not served by the API.

## Scheduling

Upstream publishes once a day. The published schedule runs every 6 hours, but because the 6-hour freshness check is measured from the end of the previous run, every second run skips itself, so the processor really works about every 12 hours. `5 */12 * * *` states that plainly; daily would also be enough. To change it, edit the schedule where your onprem-k3s fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap, and skipped runs cost one database read.

## Hardware

The published CPU and memory fit. The work is a few dozen small HTTP fetches and upserts; no scratch disk beyond `/tmp`. Network volume is a few megabytes per run. Database growth is thousands of time-series points per day across all tags.

## Depends on and feeds

Counts attach to CVE records, so run a CVE source such as [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) first. Feeds [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/).

## Use cases

- See which of your exposed CVEs are being exploited at scale today, and which are surging.
- The CLI reads it with `vulnesis vdb iocs` and `vulnesis vdb sightings`, and it raises exploitation maturity in `vulnesis vdb remediation plan`, with `VULNESIS_API_URL` set to your vdb-api.
- It is the main sensor input to the Vulnesis KEV catalogue.
