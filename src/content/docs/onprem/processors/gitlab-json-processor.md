---
title: "GitLab CVE records"
nav: "GitLab CVEs"
description: "Imports the CVE records GitLab issues as a CNA for GitLab itself, and builds CRIT records for GitLab.com and self-managed instances."
order: 202
group: "Ecosystem advisory databases"
sources: ["processors.json@20b53560", "https://gitlab.com/gitlab-org/cves"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "20 */6 * * *"
rawEndpoint: "none"
---
This processor imports the CVE records GitLab publishes for its own products (GitLab CE/EE, Runner and related components) and turns each one into cloud-resource (CRIT) records for GitLab.com and self-managed installs.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `gitlab-json-processor` |
| Image | `go-processors:gitlab-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 8 * * *` UTC, daily at 08:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

GitLab Security, acting as a CVE Numbering Authority, publishes the [gitlab-org/cves](https://gitlab.com/gitlab-org/cves) repository: one CVE JSON file per advisory, in year folders. Recent files use CVE Record Format 5.x; older files use the 4.0 format. New records cluster around GitLab's scheduled patch releases (twice a month, plus critical releases). The set is small, about 1,300 records.

Each run downloads the whole repository as one tarball from `gitlab.com` over HTTPS. Nothing is cloned and `/data` is not used. Allow `gitlab.com` on your egress list.

## Licence and passthrough

The repository does not carry a licence that the Vulnesis licensing appendix records; check the publisher's terms before redistributing. CVE records from a CNA are also published through the CVE Program under its terms of use. Record content is served as published, tagged with source `gitlab`. CRIT records (service, resource type, fix responsibility) are Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cveMetadata.cveId` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `cveMetadata.datePublished`, `dateUpdated`, `state` | `cveMetadata.datePublished`, `dateUpdated`, `state` | `/v2/vuln/{identifier}`, `/timeline` |
| `containers.cna.title`, `descriptions` | `containers.cna.title`, `descriptions` | `/v2/vuln/{identifier}` |
| `containers.cna.metrics` | `containers.cna.metrics` | `/v2/vuln/{identifier}` |
| `containers.cna.problemTypes` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}`, `/cwe-guidance` |
| `containers.cna.affected[]` (`vendor`, `product`, `versions`) | `affected[].vendor`, `product`, `versions[]` | `/v2/vuln/{identifier}/affected` |
| `containers.cna.references` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `affected[].product`, title text | CRIT `service`, `resource_type` | `/v2/crit/lookup` |

## Processing conditions and source shortcomings

- 4.0-format files are converted to the 5.x shape; their title is taken from the first sentence of the description.
- Files without a CVE id are skipped. Files that fail to parse are quarantined and the run continues.
- Each file's hash is compared with the stored one; unchanged records are not rewritten.
- With `--emit-crit=true` (set in the published command), every record yields two CRIT records, `gitlab_saas` and `gitlab_self_managed`, both marked fixed. Mentions of Runner, Dedicated, Dependency Proxy or Container Registry add more. A record that matches no CRIT template is offered to AI CRIT inference instead.
- The processor skips its run if the last completed run was less than 24 hours ago. With the published daily schedule, a run that starts a few minutes earlier than the previous one finished is skipped, so in practice it updates every second day.
- The `gitlab` source name is shared with the [Gemnasium processor](/onprem/processors/gemnasium-git-processor/). For a CVE both know, whichever ran last owns the record's title, vector and raw payload.
- No AI enrichment runs on these records.
- The same records reach the VDB through MITRE's CVE list, so this source mostly adds a second, GitLab-tagged copy plus the CRIT records.
- Records describe GitLab products, not packages in a registry, so they add no package versions for lockfile scans.

## API endpoints

- `/v2/vuln/{identifier}`: a record with `x_dataSource` `gitlab` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected`: GitLab product ranges.
- `/v2/crit/lookup` and `/v2/crit/lookup/{provider}/{service}/{resource_type}`: records for provider `gitlab`.
- `/v2/vuln/{identifier}/timeline`: published and updated events.

**Raw endpoint:** none. Each CVE file is archived to the object store but not served by the API.

## Scheduling

Recommended: `20 */6 * * *`. Because of the 24-hour skip rule, running every six hours gives an update every 24 to 30 hours; skipped runs cost one database lookup. The published daily schedule is not right: it updates every other day. Runs never overlap; a run reaching its time budget stops cleanly and the next one resumes through the per-record hashes.

To change it in a fork of onprem-k3s, edit where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit with room: the whole tarball (a few megabytes) is held in memory. `/tmp` must be writable. Database growth is about 1,300 records plus two or more CRIT records each.

## Depends on and feeds

- Best run after [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) so the canonical published date is available for CRIT records.
- CRIT records with no template match wait for [CRIT inference](/onprem/processors/crit-inference-processor/).

## Use cases

- Look up which GitLab deployments need customer action for a CVE through `/v2/crit/lookup`.
- `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`) shows GitLab's own wording and scores beside NVD's.
