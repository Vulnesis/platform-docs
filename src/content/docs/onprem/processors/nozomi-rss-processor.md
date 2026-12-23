---
title: "Nozomi Networks PSIRT advisories"
nav: "Nozomi Networks"
description: "Imports Nozomi Networks PSIRT advisories (NN-YYYY:N-N) for its OT and IoT security products: Guardian, CMC, Arc, Vantage and N2OS."
order: 521
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://security.nozominetworks.com/rss.xml"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 7 * * MON"
rawEndpoint: "none"
---
Imports Nozomi Networks' own product security advisories, so operators of Nozomi Guardian, CMC, Arc or Vantage in OT networks can look them up locally.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `nozomi-rss-processor` |
| Image | `go-processors:nozomi-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 7 * * MON` UTC, weekly on Monday at 07:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Nozomi Networks publishes advisories on its incident response portal with an RSS 2.0 feed. Each advisory item has the advisory id as its title (`NN-2026:25-01`), a one-line summary as its description (for example "Authenticated RCE in update functionality in Guardian/CMC before 26.5.0"), a link and a date. The feed also carries "Security notices" about third-party issues. Volume: a few dozen advisories in all, one or two a month.

Outbound host: `security.nozominetworks.com`. Nothing is cloned.

## Licence and passthrough

The feed states no licence. The Vulnesis [licensing appendix](/vdb-api/sources/licensing/) lists Nozomi Networks PSIRT under implicit or no stated licence: a published advisory feed is taken as permission to aggregate for the purpose it was published. Check Nozomi's terms before redistributing. The summary is served as published, tagged `nozomi`; the product name and the derived CVSS v4.0 vector are Vulnesis-derived. If you redistribute API output, attribute Nozomi Networks and keep the advisory link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `<title>` (advisory id) | `cveMetadata.cveId` (`NN-YYYY:N-N`) | `/v2/vuln/{identifier}` |
| `<description>` | `containers.cna.title`, `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| Product named in `<description>` (Guardian, CMC, Arc, Vantage, N2OS) | `containers.cna.affected` (`vendor` `Nozomi Networks`, `product`) | `/v2/vuln/{identifier}/affected` |
| `<link>` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Advisories are items whose title matches the `NN-YYYY:N-N` pattern. "Security notices" items (Nozomi's research on other vendors' software, with a CVE in the title) are stored under that CVE, with no product and no affected vendor; a notice without a CVE is skipped.
- Each advisory is hashed from its title, guid, link and date; unchanged ones are skipped.
- The first product name found in the summary is recorded; an advisory naming two products (Guardian/CMC) records one.
- A CVSS v4.0 vector derived by keyword rules from the summary is added to the metrics.
- No CRIT records: the products are customer-run appliances.
- The feed carries no CVE ids for Nozomi's own advisories, so those records are not linked to CVEs; a CVE lookup shows only the security notices.
- The fixed version is in the summary prose ("before 26.5.0") and is not parsed into a version range, and Nozomi's own CVSS score (on the advisory page) is not fetched.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/) with the `NN-` id: a record with `x_dataSource` `nozomi`. With a CVE id, the security notice for that CVE.
- [`/v2/vuln/{identifier}/affected`](/vdb-api/reference/endpoints/): the Nozomi product.
- [`/v2/search/vulns`](/vdb-api/reference/endpoints/): find advisories by id or summary text.

**Raw endpoint:** none: advisory payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `0 7 * * MON` (UTC), the published schedule; one or two advisories a month need no more. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping. Each run is one feed request and writes only changed advisories, so daily runs cost almost nothing.

## Hardware

The published CPU and memory fit with room to spare. One feed request of a few tens of KB per run. Writable `/tmp` only. Database growth: a few dozen records.

## Depends on and feeds

- Runs on its own; nothing depends on it.

## Use cases

- Check your Nozomi Guardian or CMC version against Nozomi's advisories with `vulnesis vdb vuln`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Include Nozomi advisories in OT asset reviews alongside ICS advisories from other sources.
