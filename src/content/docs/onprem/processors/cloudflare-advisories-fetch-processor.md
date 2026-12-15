---
title: "Cloudflare security advisories"
nav: "Cloudflare"
description: "Lists Cloudflare's own security advisories from its GitHub advisories, CVE blog posts and security changelogs, linked to the CVEs they name."
order: 509
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://github.com/cloudflare/advisories/security/advisories"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 12 * * *"
rawEndpoint: "none"
---
Records each Cloudflare security advisory as an index entry (id, title, date, link) and links it to the CVEs it names, so a CVE lookup shows that Cloudflare published something about it.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cloudflare-advisories-fetch-processor` |
| Image | `go-processors:cloudflare-advisories-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 12 * * *` UTC, daily at 12:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Cloudflare has no CVE-style advisory namespace. The processor reads three public surfaces, in this order:

1. The published GitHub Security Advisories of the `cloudflare/advisories` repository, through the GitHub REST API.
2. The Cloudflare blog's CVE tag RSS feed.
3. Three Cloudflare developer changelog feeds (application security, security overview, WAF).

Cloudflare publishes a few advisories a year; the blog and changelogs add a few CVE-related posts a month. Outbound hosts: `api.github.com`, `blog.cloudflare.com`, `developers.cloudflare.com`. Nothing is cloned. The GitHub call is unauthenticated (one request per run), which fits well inside GitHub's anonymous rate limit.

## Licence and passthrough

GitHub repository advisories, blog posts and changelog entries are Cloudflare content under Cloudflare's and GitHub's terms; no open licence is stated for the blog or changelog. Only the title, date and link are stored, so very little upstream text is passed through. Records are tagged `cloudflare`. If you redistribute API output, keep the link back to Cloudflare.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| GitHub `ghsa_id`; blog and changelog entries get a minted `CFADVISORY-{year}-{slug}` or `CFADVISORY-CL-{feed}-{slug}` | `cveMetadata.cveId` | `/v2/cloudflare/archive/{month}` |
| GitHub `cve_id`; `CVE-` ids found in blog or changelog text | `x_aliases` on the CVE record | `/v2/vuln/{identifier}` |
| GitHub `summary`, blog and changelog `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| GitHub `html_url`, blog `link`, changelog `link` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| GitHub `published_at`, blog `pubDate`, changelog `updated` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- GitHub advisories are canonical. A blog post or changelog entry is dropped when every CVE it names was already seen in an earlier surface in the same run.
- A changelog entry is kept only if its text names a CVE and contains a security word (vulnerability, security, CVE, fixed, patch).
- Each record is hashed from its id, update time and text; unchanged records are skipped on later runs.
- Description, CVSS score and affected packages that GitHub provides are not stored. Records are title-only by design today.
- CRIT cloud-resource records are not produced on the published command. Adding `--emit-crit=true` to the processor's arguments turns on CRIT staging for advisories that describe a flaw in a Cloudflare service (not "the WAF blocks CVE-X"); CRIT staging writes to your object store and needs the CRIT dictionaries the image ships.
- Shortcoming: only the first 100 GitHub advisories are read. The repository is well under that today.
- Shortcoming: minted `CFADVISORY-*` ids are built from the post title, so a retitled post creates a second record.

## API endpoints

- [`/v2/cloudflare/archives` and `/v2/cloudflare/archive/{month}`](/vdb-api/reference/endpoints/) list the advisories by month.
- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a CVE record lists the Cloudflare advisory id in `x_aliases`; the advisory record carries `x_dataSource` `cloudflare`.
- With CRIT turned on: [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `cloudflare`, and `x_crit` on the CVE record.

**Raw endpoint:** none: upstream payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `0 12 * * *` (UTC), the published schedule. Upstream changes a few times a month, so daily is ample and weekly would also do. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and do not let runs overlap (onprem-k3s forbids it). Every run re-reads all three surfaces but writes only changed records, so a run costs a few dozen requests.

## Hardware

The published CPU and memory are generous for this workload. No scratch disk beyond a writable `/tmp`; nothing in `/data`. Network per run is well under 1 MB. Database growth is a few hundred small records over the life of the source.

## Depends on and feeds

- CVE aliases connect to CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- With CRIT on, advisories that match no known Cloudflare service are offered to [CRIT inference](/onprem/processors/crit-inference-processor/).

## Use cases

- See whether Cloudflare commented on or fixed a CVE that affects services you put behind it, with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Browse Cloudflare's advisories by month from the Cloudflare archive routes.
