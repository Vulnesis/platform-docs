---
title: "OVHcloud status incidents for CVEs"
nav: "OVHcloud"
description: "Links OVHcloud status-page incidents that name a CVE to your CVE records, and records OVHcloud managed services in CRIT where an incident names them."
order: 523
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://public-cloud.status-ovhcloud.com/api/v2/incidents.json"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * THU"
rawEndpoint: "none"
---
Adds a reference to OVHcloud's status-page incident on CVE records you already hold, when OVHcloud opens an incident about an upstream CVE in a managed product, and records CRIT entries for the OVHcloud service named. It creates no vulnerability records of its own.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ovhcloud-json-processor` |
| Image | `go-processors:ovhcloud-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 6 * * THU` UTC, weekly on Thursday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

OVHcloud has no PSIRT advisory feed. Its public status pages (Atlassian Statuspage) sometimes open incidents for upstream CVEs that affect managed products such as cPanel, Managed Kubernetes, ESXi-based dedicated servers and Public Cloud compute and storage. The processor reads the standard `/api/v2/incidents.json` endpoint of six status pages (bare-metal servers, customer service, hosted private cloud, network, public cloud, web cloud), up to 20 pages of 50 incidents each, and scans each incident's `name` and every `incident_updates[].body` for `CVE-` ids. Expect a few dozen CVE-naming incidents a year.

Outbound hosts: `bare-metal-servers.status-ovhcloud.com`, `customer-service.status-ovhcloud.com`, `hosted-private-cloud.status-ovhcloud.com`, `network.status-ovhcloud.com`, `public-cloud.status-ovhcloud.com`, `web-cloud.status-ovhcloud.com`. Nothing is cloned.

## Licence and passthrough

Status pages are OVHcloud content under its website terms; no open licence is stated. Only the incident title (prefixed with the status page name) and its shortlink are stored, so no incident text is passed through. CRIT records are Vulnesis-derived. If you redistribute API output, the reference is a link to OVHcloud's page.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `incidents[].shortlink` | `containers.cna.references[].url`, `tags` `vendor` | `/v2/vuln/{identifier}` |
| `incidents[].name` with the status page name | reference title | `/v2/vuln/{identifier}/advisories` |
| `CVE-` ids in `name` and `incident_updates[].body` | which CVE records get the reference | `/v2/vuln/{identifier}` |
| Product keywords (Managed Kubernetes, Object Storage, dedicated server, VPS, cPanel, Plesk) | `x_crit`; CRIT records | `/v2/crit/lookup/...` |

## Processing conditions and source shortcomings

- An incident with no CVE id is ignored.
- The reference is attached to every per-source record you already hold for the CVE. A CVE you do not hold yet is skipped; since each run re-reads the incident history, it is linked on a later run once the CVE exists.
- A run within 24 hours of the last completed run exits without fetching.
- The same CVE in incidents on two status pages gives two references.
- CRIT staging is on in the published command: one record per CVE and source record for the OVHcloud service the incident names. Incidents with no mapped product are offered to CRIT inference.
- Every run inserts every reference again: duplicates are not detected, so each CVE record gains one more copy of the same OVHcloud link per run. Run this processor sparingly until that is fixed.
- Shortcoming: incidents are operational notices, not advisories: no OVHcloud id, no score, no affected versions, and the CVE is often added in a later update rather than the title.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): the incident appears in `containers.cna.references` of each per-source record for the CVE.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the reference with its title.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `ovh`, and `x_crit` on the CVE record.

**Raw endpoint:** none: incident payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `0 6 * * THU` (UTC), the published schedule, and no more often: CVE incidents are rare, and every run adds duplicate references. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping.

## Hardware

The published CPU and memory fit with room to spare. Network per run is up to 120 small JSON pages (six status pages, up to 20 each), a few MB. Writable `/tmp` only; nothing in `/data`. Database growth is small per run but cumulative because of the duplicate references.

## Depends on and feeds

- Needs CVE records first: run [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-recent-json-processor/) before relying on it.
- Feeds [CRIT inference](/onprem/processors/crit-inference-processor/) with incidents it could not classify.

## Use cases

- See whether OVHcloud acknowledged a CVE in a managed product you run there, with `vulnesis vdb vuln`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Check from the CRIT record whether an OVHcloud managed service needs customer action.
