---
title: "DigitalOcean security blog"
nav: "DigitalOcean"
description: "Links DigitalOcean security blog posts to the CVEs they discuss, and records DigitalOcean managed services as not affected where a post says so."
order: 512
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://www.digitalocean.com/blog?topic=security"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 5 * * WED"
rawEndpoint: "none"
---
Adds a reference to DigitalOcean's commentary on CVE records you already hold, and records CRIT entries when a post says a DigitalOcean managed service is handled. It creates no vulnerability records of its own.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `digitalocean-fetch-processor` |
| Image | `go-processors:digitalocean-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 5 * * WED` UTC, weekly on Wednesday at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

DigitalOcean has no PSIRT advisory feed. Its blog's security topic page occasionally carries posts about third-party CVEs that affect infrastructure DigitalOcean runs for customers (kernel, OpenSSH, PostgreSQL, container runtimes) and what DigitalOcean did about them. The processor scrapes the server-rendered topic page for post links, then each post for its title, publication time and `CVE-` ids. Expect three to five CVE-mentioning posts a year.

Outbound host: `www.digitalocean.com`. Nothing is cloned.

## Licence and passthrough

Blog posts are DigitalOcean content under its website terms. Only the post title and URL are stored, as a reference, so no post text is passed through. CRIT records are Vulnesis-derived from the post. If you redistribute API output, the reference is a link to DigitalOcean's page; check DigitalOcean's terms before copying post content.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Post URL | `containers.cna.references[].url`, `tags` `third-party-analysis` | `/v2/vuln/{identifier}` |
| Post `<h1>` title | reference title | `/v2/vuln/{identifier}/advisories` |
| `CVE-` ids in the post body | which CVE records get the reference | `/v2/vuln/{identifier}` |
| Product keywords (Droplet, Managed Kubernetes, App Platform, Spaces, Managed Databases) | `x_crit`; CRIT records with `vex_status` `not_affected` | `/v2/crit/lookup/...` |

## Processing conditions and source shortcomings

- A post with no CVE id is ignored.
- The reference is attached to every per-source record you already hold for that CVE (MITRE, NVD, GHSA and so on). A CVE you do not hold yet is skipped; because each run re-reads every post, it is linked on a later run once the CVE exists.
- Re-running over the same post adds nothing: an identical reference is not inserted twice.
- A run within 24 hours of the last completed run exits without fetching.
- CRIT staging is on in the published command. A post that names a DigitalOcean product the CRIT dictionary knows produces a record saying the provider handled it (`not_affected`, provider only, automatic). Load balancer and VPC mentions have no dictionary entry and produce a reference only.
- Shortcoming: blog posts are commentary, not advisories. There is no DigitalOcean id, no score, no affected version and no statement for products the post does not name.
- Shortcoming: the scraper depends on the blog's page markup; a redesign can silently return no posts.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): the post appears in `containers.cna.references` of each per-source record for the CVE.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the reference with its title.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `digitalocean`, and `x_crit` on the CVE record.

**Raw endpoint:** none: post pages are archived to the object store but not served by the API.

## Scheduling

Recommended `0 5 * * WED` (UTC), the published schedule; a few posts a year do not justify more. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. Runs inside 24 hours of the previous one exit at once.

## Hardware

The published CPU and memory fit with room to spare. Network per run is the topic page plus each linked post, a few MB of HTML. Writable `/tmp` only; nothing in `/data`. Database growth: references in the hundreds at most (one per CVE per source record per post).

## Depends on and feeds

- Needs CVE records first: run [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-recent-json-processor/) before relying on it.
- Posts that name no mapped product are offered to [CRIT inference](/onprem/processors/crit-inference-processor/).

## Use cases

- See whether your DigitalOcean managed service needs action on a widely exploited CVE, from the CRIT record.
- Follow the vendor's commentary from a CVE with `vulnesis vdb vuln` or `vulnesis vdb advisories`, pointed at your vdb-api through `VULNESIS_API_URL`.
