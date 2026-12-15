---
title: "CISA cybersecurity advisories (CERT-US)"
nav: "CERT-US (CISA)"
description: "CISA cybersecurity and ICS advisories from the public RSS feed, stored per CVE with CVSS vectors, CWEs and affected products."
order: 613
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://www.cisa.gov/cybersecurity-advisories/all.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 5,17 * * *"
rawEndpoint: "none"
---
`cert-us-rss-processor` reads the CISA cybersecurity advisories feed and adds a `cert-us` record to every CVE an advisory names, so your VDB shows CISA's ICS and alert coverage beside the CVE and NVD records.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-us-rss-processor` |
| Image | `go-processors:cert-us-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 5 * * *` UTC, daily at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Cybersecurity and Infrastructure Security Agency (CISA) publishes one RSS 2.0 feed of all its advisories at [cisa.gov/cybersecurity-advisories/all.xml](https://www.cisa.gov/cybersecurity-advisories/all.xml). It mixes ICS and ICS medical advisories (structured HTML with CVSS vectors, CWE ids, affected products and critical infrastructure sectors) with alerts such as KEV catalogue additions. The feed is a rolling window of roughly the 30 most recent items; CISA adds several items on most working days.

Outbound host: `www.cisa.gov`, one request per run. No credential. Nothing is cloned and no scratch disk is used.

## Licence and passthrough

CISA advisories are US government works and not subject to copyright in the United States (17 U.S.C. § 105), so redistribution is unrestricted; vendor material quoted inside an advisory keeps its own terms. Text, vectors and references are served as published, tagged `cert-us`. Vulnesis-derived fields: the vendor name guessed from each product string, and a CVSS v4.0 vector derived from the English summary by keyword rules. If you redistribute API output, CISA content can go out as-is; label the derived vector as yours.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids found in `description` | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `Summary` section, else first 1,000 characters of `description` | `containers.cna.descriptions[].value` (`lang` `en`), `descriptions[].source` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `pubDate` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `CVSS:` vectors and the summary table score | `containers.cna.metrics[].cvssV3_1` / `cvssV4_0` | `/v2/vuln/{identifier}` |
| `CWE-` ids | `containers.cna.problemTypes` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/cwe-guidance` |
| `Affected Products` list items | `containers.cna.affected[].vendor`, `.product` | `/v2/vuln/{identifier}/affected` |
| `link` and every `href` | `containers.cna.references[].url`, `references` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- Items that name no CVE (general briefings) are skipped.
- A multi-CVE advisory becomes one record per CVE, each carrying the whole advisory's vectors, CWEs and products. The co-listed CVEs are not recorded as aliases of each other.
- Every vector in an advisory gets the advisory's single summary score when there is more than one vector, because the feed carries only the highest score.
- An advisory is skipped when its URL was seen before and its feed id, title and publication date are unchanged; an edit that keeps those three is not picked up. Use the `--all` or `--force` flag to reprocess.
- The upstream item, with its full HTML, is archived to the object store; a failed store is quarantined there instead.
- No AI calls are made, although the manifest passes AI settings to the task.
- Weakness: per-CVE scores exist only on the full advisory page, so per-CVE severity from this source is approximate. KEV alerts carry no vectors, CWEs or products, only the CVE id and title.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `x_dataSource` `cert-us`.
- `/v2/info/{identifier}`: `cert-us` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: `descriptions[]` and advisory `references` with `source` `cert-us`.
- `/v2/vuln/{identifier}/affected`: CISA's vendor and product strings, with no version ranges.
- `/v2/vuln/{identifier}/timeline`: the advisory link as an `advisory` event.

**Raw endpoint:** none: upstream items are archived to the object store but not served by the API.

## Scheduling

Recommended `0 5,17 * * *`: CISA publishes during US working hours and the feed window is short, so two runs a day keep same-day advisories without risk of an item scrolling out. The published schedule is daily, which is enough unless CISA publishes more than about 30 items between runs. In a fork of onprem-k3s, change the schedule where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap. A run with no new items finishes in seconds, so extra runs cost almost nothing.

## Hardware

The published CPU and memory are ample: the feed is under a megabyte and parsed in memory. No `/data` use; `/tmp` must be writable. Network per run is one feed download. Database growth is a few hundred per-source CVE records a month.

## Depends on and feeds

Nothing must run first. Records attach to the same CVE ids written by [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and [nist-nvd-recent-json-processor](/onprem/processors/nist-nvd-recent-json-processor/); CISA's KEV flags themselves come from [cisa-kev-json-processor](/onprem/processors/cisa-kev-json-processor/), not from this feed.

## Use cases

- See CISA's ICS advisory text, products and CWEs for a CVE with `vulnesis vdb advisories` and `vulnesis vdb vuln`, with the CLI pointed at your vdb-api through `VULNESIS_API_URL`.
- Find industrial control system exposure in your estate by vendor and product through `/v2/vuln/{identifier}/affected` (`vulnesis vdb affected`).
- In Vulnesis's hosted Resolve Platform, the same records feed the Lookup advisories view.
