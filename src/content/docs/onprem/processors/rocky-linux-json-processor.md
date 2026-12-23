---
title: "Rocky Linux errata (Apollo)"
nav: "Rocky Linux"
description: "Rocky Linux security advisories (RLSA) from the Apollo errata API, with the fixed RPM builds per Rocky release and architecture."
order: 314
group: "Linux distributions"
sources: ["processors.json@7c297161", "https://apollo.build.resf.org"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "30 14 * * *"
rawEndpoint: "none"
---
`rocky-linux-json-processor` loads Rocky Linux security advisories so the API can name the Rocky RPM build that fixes a CVE on each Rocky release.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `rocky-linux-json-processor` |
| Image | `go-processors:rocky-linux-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 14 * * *` UTC, daily at 14:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 240 min expected; stopped after 960 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Rocky Enterprise Software Foundation publishes its errata through the Apollo Errata Management API at [apollo.build.resf.org](https://apollo.build.resf.org), in two paginated JSON forms: an OSV feed and a native advisory feed listing CVEs, affected products, RPM packages (NEVRA) and Bugzilla tickets. Human-readable pages live at `errata.rockylinux.org`. Rocky rebuilds Red Hat errata, so new advisories appear most days, a few days after the matching RHSA; the corpus is several thousand advisories.

Egress: `apollo.build.resf.org` over HTTPS. A health check runs first, and the run fails if Apollo is down. Nothing is cloned.

## Licence and passthrough

Apollo does not state a data licence. The advisory text is largely derived from Red Hat errata. Vulnesis serves the content as published, tagged with its source; no fields are Vulnesis-derived and no AI inference runs. Check the publisher's terms before redistributing API output that includes these records.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Advisory `cves[].cve` | `cveMetadata.cveId` (source `rocky_linux_advisory`) | `/v2/vuln/{identifier}` |
| Advisory `name` (RLSA id) | alias of each CVE record | `/v2/vuln/{identifier}` |
| OSV `id`, `upstream[]` | `cveMetadata.cveId` (source `rocky_linux_osv`), CVE aliases | `/v2/vuln/{identifier}` |
| `synopsis`, `topic`, `description` | `containers.cna.title`, `descriptions[].value` | `/v2/vuln/{identifier}` |
| `cves[].cvss3_scoring_vector`, `cvss3_base_score` | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `cves[].cwe` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}` |
| `affected_products[].variant`, `name` | `containers.cna.affected[].vendor`, `product` | `/v2/vuln/{identifier}/affected` |
| `packages[].nevra` | `affected[].packageName`, `versions[].lessThan` (`versionType` `rpm`) | `/v2/vuln/{identifier}/affected` |
| `fixes[].ticket_id` | Bugzilla link in `references[].url` | `/v2/vuln/{identifier}` |
| Advisory page | `references[].url` on `errata.rockylinux.org` | `/v2/vuln/{identifier}/fixes/distributions` |

## Processing conditions and source shortcomings

- Both feeds are stored under separate source values. The advisory feed gives one record per CVE listed, with the RLSA id as an alias; other CVEs in the same advisory are not aliased to each other. The OSV feed gives one record per RLSA id with its CVEs as aliases.
- Each package NEVRA becomes an affected range from `0` to below that build, per product and package.
- Every run walks both feeds to the end, newest first, taking the page count from the totals Apollo reports. OSV advisories whose hash is unchanged are skipped; an advisory-feed entry is read again when its `updated_at` is later than the mark saved for it. Each record is written in its own transaction with up to three attempts.
- A run stops at its soft deadline, and the OSV feed may use at most half of it. A run that did not reach the end of a feed reports truncated and the next continues past what is stored. A failed page is read again on the next run; a failed advisory is tried again after 12 hours, then after 2, 4, 8 and 16 days, then every 30.
- Listing takes time: a page takes 3 to 20 seconds and the two feeds have about 400 pages, so reading them uses around 40 minutes of the run even when nothing changed.
- Rocky lists CVEs in OSV `upstream`, not `aliases`, and gives only CVSS v3 per CVE. Fixed versions are exact builds, so a host on an older Rocky minor release matches by RPM comparison, not by release name.

## API endpoints

- `/v2/vuln/{identifier}` returns records with `source` `rocky_linux_advisory` (CVE ids) and `rocky_linux_osv` (RLSA ids).
- `/v2/vuln/{identifier}/fixes/distributions` lists `distro=rockylinux` entries with `advisoryId` `RLSA-...` from the errata link, and adds entries from the affected rows.
- `/v2/vuln/{identifier}/affected` with `ecosystem` or `package` returns the RPM ranges.
- `/v2/vuln/{identifier}/remediation-plan` treats RLSA links as distribution advisories.

**Raw endpoint:** none: each upstream advisory is archived to the object store but not served by the API.

## Scheduling

Daily at `30 14 * * *` UTC suits Rocky's cadence of a few advisories a day, and the published schedule is already right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. Every run lists both feeds in full, so running more often adds about 40 minutes of API reads per run but little database work.

## Hardware

The published CPU and memory fit: pages are small JSON documents processed by a handful of workers. Scratch use is negligible; `/tmp` must be writable. Network per run is a few megabytes. Database growth is a few records per advisory, tens of thousands over the full history.

## Depends on and feeds

- No processor must run first.
- It complements [`redhat-csaf-processor`](/onprem/processors/redhat-csaf-processor/): the CVE is the same, the fixed build differs.

## Use cases

- `vulnesis vdb fixes` and `vulnesis vdb remediation plan` against your vdb-api with `VULNESIS_API_URL` give Rocky hosts their own RLSA and package build, not the RHEL one.
- `vulnesis scan` and `vulnesis vdb affected` use the RPM ranges to decide whether an installed Rocky package is still vulnerable.
- In Vulnesis's hosted Resolve Platform, the same data appears in the distribution fixes on vulnerability pages.
