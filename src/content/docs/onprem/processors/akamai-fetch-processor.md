---
title: "Akamai PSIRT advisories"
nav: "Akamai"
description: "Fetches Akamai's first-party security advisories (Guardicore, App & API Protector, Linode and others) from its advisory pages, with optional AI enrichment."
order: 503
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://www.akamai.com/blog/security"]
checked: ["vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "22 Dec 2026"
recommendedSchedule: "0 5 * * 0"
rawEndpoint: "none"
---
`akamai-fetch-processor` fetches Akamai's own vulnerability advisories, which Akamai publishes only as web pages, and stores one record per advisory under the CVE named in its title.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `akamai-fetch-processor` |
| Image | `go-processors:akamai-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 5 * * SUN` UTC, weekly on Sunday at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | `AKAMAI_PROXY_TOKEN`, `AKAMAI_PROXY_URL` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Akamai's PSIRT publishes advisories for its own products (Guardicore, App & API Protector, Kona Site Defender, Edge DNS, EdgeWorkers, Bot Manager, and Linode since the acquisition) as web pages with slugs of the form `advisory-cve-YYYY-NNNN-...`. The older addresses under `www.akamai.com/blog/security/` and `/blog/security-research/` now serve the advisory from `/newsroom/security-advisories/`. Each page carries a JSON-LD block: a `TechArticle` on the newsroom pages, a `BlogPosting` on the older blog pages; the processor reads both. Volume is low: roughly 5 to 15 advisories a year.

The processor finds advisories in Akamai's blog feed, which lists each new advisory as it is published, and follows links to other `advisory-cve-` pages it finds on each advisory. Pages are fetched six seconds apart through a client that presents a Chrome TLS fingerprint, which Akamai's bot gate expects.

Outbound hosts: `feeds.feedburner.com` (the blog feed) and `www.akamai.com`, both HTTPS. When AI enrichment is configured, also your own AI gateway (`AI_GATEWAY_URL`). Nothing is cloned.

## Egress proxy

Akamai's gate also weighs the network a request comes from. If your host's network gets HTTP 403 from `www.akamai.com`, give the task a relay on a network Akamai answers: set `AKAMAI_PROXY_URL` and `AKAMAI_PROXY_TOKEN` and every advisory page is fetched through it. The blog feed is always fetched directly. The relay and the steps are in [Egress proxy for a source](/onprem/components/processors/#egress-proxy-for-a-source).

## Licence and passthrough

No redistribution licence is stated for Akamai's advisory pages, and the source is not listed in the Vulnesis licensing appendix: Akamai's website terms apply, so check the publisher's terms. Note that collection depends on passing Akamai's bot gate with a browser TLS fingerprint; decide whether that is acceptable under your own policy before enabling the task. Content is tagged with the source `akamai`. Vulnesis-derived fields: a CVSS v4.0 vector computed from the description text, and, when AI is configured, inferred CWE, ATT&CK techniques and affected-version data.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| First CVE id in the title (else body) | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| Page slug, as `akamai-<slug>` | `aliases` | `/v2/info/{identifier}` |
| JSON-LD `headline` (else page heading) | `containers.cna.title` | `/v2/vuln/{identifier}` |
| JSON-LD `datePublished`, `dateModified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| JSON-LD `description` | `descriptions` | `/v2/vuln/{identifier}/advisories` |
| CVSS vector in the body, when present | `metrics` | `/v2/vuln/{identifier}` |
| Page URL | `references` | `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- Each page is hashed over its stable fields (slug, title, description, dates, CVE list); an unchanged page is skipped after download.
- The product family is inferred from the title for vendor and product labels. No affected-version rows are written.
- A CVSS metric is written only when a vector appears in the page; most posts state only a severity word.
- Every extra CVE mentioned in the body is offered as an alias, but CVE-to-CVE aliases from one page are suppressed; the `akamai-<slug>` alias is kept and appears as its own placeholder id.
- When the LLM gateway is configured ([Bring your own AI](/onprem/components/ai/)), stored records are passed to AI enrichment (CWE, ATT&CK and affected versions; see the AI notes for the platform). Without it the step is skipped.
- Each run reads the blog feed for advisory pages and adds the pages linked from them. When the feed cannot be read, the run uses the built-in list of advisory pages.
- A page answered with HTTP 403 is archived to the object store and counted as blocked; the run goes on to the next page. Set the [egress proxy](#egress-proxy) when pages are blocked from your network.

## API endpoints

- `/v2/vuln/{identifier}`, `/v2/info/{identifier}`: per-source record `akamai`.
- `/v2/vuln/{identifier}/advisories`: description and the advisory link.
- `/v2/vuln/{identifier}/cwe-guidance`, `/v2/vuln/{identifier}/attack-techniques`: AI-inferred data, when AI is configured.

**Raw endpoint:** none: fetched pages are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 5 * * 0` (Sunday 05:00 UTC), the published schedule. Akamai publishes a handful of advisories a year, and each run re-fetches every known page at six-second spacing, so more frequent runs add load on Akamai's edge for no gain.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are more than enough. No scratch disk beyond writable `/tmp`. Network volume is a few megabytes per run. Database growth is a handful of records a year.

## Depends on and feeds

No prerequisites. Records merge at query time with the same CVE from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).

## Use cases

- Read Akamai's own advisory text and link for a CVE in Akamai or Linode products with `vulnesis vdb vuln` or `vulnesis vdb advisories`, the CLI pointed at your vdb-api through `VULNESIS_API_URL`.
- With AI configured, get CWE guidance and ATT&CK mappings for these CVEs through `vulnesis vdb cwe guidance` and `vulnesis vdb attack-techniques`.
