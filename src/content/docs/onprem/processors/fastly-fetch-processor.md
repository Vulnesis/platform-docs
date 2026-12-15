---
title: "Fastly security advisories and commentary"
nav: "Fastly"
description: "Links Fastly security blog posts to the CVEs they discuss, and records Fastly services as not affected or mitigating where a post says so."
order: 514
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://www.fastly.com/security-advisories/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * TUE"
rawEndpoint: "none"
---
Adds a reference to Fastly's security commentary on CVE records you already hold, and records CRIT entries when a post names a Fastly service. It creates no vulnerability records of its own.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `fastly-fetch-processor` |
| Image | `go-processors:fastly-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 6 * * TUE` UTC, weekly on Tuesday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Fastly has no CVE namespace or advisory feed. Its security advisories page is an alias of the security category of its blog, where Fastly explains what a widely exploited CVE means for traffic it fronts and which of its products (Next-Gen WAF, Compute, the edge cloud) were affected or mitigate it. The processor walks every listing page from the first to the last, then fetches each post with a one-second pause and extracts its title, date and `CVE-` ids. A handful of CVE-mentioning posts appear each year.

Outbound host: `www.fastly.com`. Nothing is cloned.

## Licence and passthrough

Blog posts are Fastly content under its website terms. Only the post title and URL are stored, as a reference, so no post text is passed through. CRIT records are Vulnesis-derived. If you redistribute API output, the reference is a link to Fastly's page; check Fastly's terms before copying post content.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Post URL | `containers.cna.references[].url`, `tags` `third-party-analysis` | `/v2/vuln/{identifier}` |
| Post title | reference title | `/v2/vuln/{identifier}/advisories` |
| `CVE-` ids in the post | which CVE records get the reference | `/v2/vuln/{identifier}` |
| Fastly product names in the post | `x_crit`; CRIT records with `vex_status` `not_affected` | `/v2/crit/lookup/...` |

## Processing conditions and source shortcomings

- A post with no CVE id is skipped.
- The reference is attached to every per-source record you already hold for the CVE. A CVE you do not hold yet is skipped and picked up on a later run, since each run re-reads every post.
- An identical reference is never inserted twice, so re-runs add nothing.
- A run within 24 hours of the last completed run exits without fetching.
- CRIT staging is on in the published command: one record per CVE, source record and named Fastly service the CRIT dictionary resolves. Posts with no mapped product but a recognisable service token are offered to CRIT inference.
- Shortcoming: posts are commentary, not advisories: no Fastly id, score or version data, and the product mapping is keyword-based.
- Shortcoming: the scraper depends on the blog's markup; a redesign can silently return no posts.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): the post appears in `containers.cna.references` of each per-source record for the CVE.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the reference with its title.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `fastly`, and `x_crit` on the CVE record.

**Raw endpoint:** none: post pages are archived to the object store but not served by the API.

## Scheduling

Recommended `0 6 * * TUE` (UTC), the published schedule. A few posts a year, so weekly is enough. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. Every real run re-fetches every listing page and post, so running more often than weekly mostly adds load on Fastly's site.

## Hardware

The published CPU and memory fit with room to spare. Network per run is every listing page plus every security post, fetched one per second, which is what sets the run time. Writable `/tmp` only; nothing in `/data`. Database growth: references in the hundreds to low thousands, because each post is linked to every source record of each CVE it names.

## Depends on and feeds

- Needs CVE records first: run [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-recent-json-processor/) before relying on it.
- Feeds [CRIT inference](/onprem/processors/crit-inference-processor/) with posts it could not classify.

## Use cases

- Show, next to a CVE, what the CDN in front of your services did about it, with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Check from the CRIT record whether a Fastly service needs customer action.
