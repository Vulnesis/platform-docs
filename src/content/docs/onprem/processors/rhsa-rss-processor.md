---
title: "Red Hat Security Errata RSS feed"
nav: "Red Hat RHSA RSS"
description: "Recent Red Hat security errata from the RHSA RSS feed, stored per CVE with severity, product and errata link."
order: 313
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://security.access.redhat.com/data/meta/v1/rhsa.rss"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 */6 * * *"
rawEndpoint: "none"
---
`rhsa-rss-processor` reads Red Hat's RSS feed of recent security errata and stores one CVE-keyed record per CVE in each erratum, giving a fast, lightweight signal that Red Hat has shipped a fix.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `rhsa-rss-processor` |
| Image | `go-processors:rhsa-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 */6 * * *` UTC, every 6 hours from 00:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Red Hat publishes an RSS 2.0 feed of its most recent security errata at [security.access.redhat.com/data/meta/v1/rhsa.rss](https://security.access.redhat.com/data/meta/v1/rhsa.rss). It is a rolling window, not an archive, and changes several times each working day. Items carry the RHSA id, a title of the form "Severity: product security update", a short description and a publication date, but no CVE ids, so the processor fetches each erratum's page to find them.

Egress: `security.access.redhat.com` for the feed and `access.redhat.com` for the errata pages, over HTTPS. Nothing is cloned.

## Licence and passthrough

The feed and errata pages are Red Hat content under Red Hat's website terms; Red Hat's machine-readable security data is published under Creative Commons Attribution 4.0. The processor keeps only the id, title, severity, description, date, link and CVE ids, served as published and tagged `rhsa`. AI-inferred CWE, ATT&CK, affected-code and tree-sitter fields are Vulnesis-derived. If you redistribute API output, attribute Red Hat and check Red Hat's terms for the errata text.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids on the errata page | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<description>` | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}` |
| Severity prefix of `<title>` | `containers.cna.metrics[]` (Red Hat severity, no vector) | `/v2/vuln/{identifier}` |
| Product text of `<title>` | `containers.cna.affected[].product` (vendor `Red Hat`) | `/v2/vuln/{identifier}/affected` |
| `<link>` | `containers.cna.references[].url` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/fixes/distributions` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Each erratum's page is fetched and every `CVE-YYYY-NNNN` string on it becomes a record. An erratum whose page yields no CVE is stored under its own `RHSA-YYYY:NNNN` id instead of being dropped.
- CVEs listed together in one erratum are not aliased to each other; each record stands alone and links to the same erratum.
- The processor records a hash of each item's id, date, title and description and skips items it has already stored unchanged.
- Each CVE is written separately, so one failing CVE does not lose the rest of the erratum.
- With AI configured, each stored CVE is queued for CWE, ATT&CK, affected-code and tree-sitter inference; without it those passes are skipped.
- Shortcoming: the feed has no CVE ids, no package versions and no scores. Affected product is free text from the title, with no versions, so use [`redhat-csaf-processor`](/onprem/processors/redhat-csaf-processor/) for fixed builds.
- Shortcoming: CVE extraction scans the errata page HTML. A layout change on Red Hat's site would yield no CVEs, and such errata would land under their RHSA id.
- Shortcoming: the feed is a short rolling window with no history.

## API endpoints

- `/v2/vuln/{identifier}` returns the per-source record with `source` `rhsa`.
- `/v2/vuln/{identifier}/fixes/distributions` lists the erratum as `distro=redhat` from its `access.redhat.com` link.
- `/v2/vuln/{identifier}/remediation-plan` treats `rhsa` references as authoritative vendor distribution advisories.
- `/v2/vuln/{identifier}/affected` includes the Red Hat product row.

**Raw endpoint:** none: the processor archives its parsed copy of each erratum to the object store, not the upstream feed, and no route serves it.

## Scheduling

Every six hours, `0 */6 * * *` UTC, suits the rolling window; the published schedule is right. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (`PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap. Stored items are skipped before any page fetch, so running hourly costs little. Do not run less than daily or errata can leave the window unseen.

## Hardware

The published CPU and memory are ample: the feed is small and items are processed one at a time with a pause between page fetches. Scratch use is negligible; `/tmp` must be writable. Network per run is the feed plus one page per new erratum. Database growth is a few CVE records per erratum, a few thousand a year.

## Depends on and feeds

- No processor must run first.
- [`redhat-csaf-processor`](/onprem/processors/redhat-csaf-processor/) covers the same errata in full detail; run both for speed and depth.

## Use cases

- `vulnesis vdb fixes` and `vulnesis vdb remediation plan`, pointed at your vdb-api with `VULNESIS_API_URL`, show that a Red Hat fix exists within hours of release.
- `vulnesis triage` uses the Red Hat severity and errata link when ranking findings on RHEL hosts.
- In Vulnesis's hosted Resolve Platform, the same data appears on vulnerability pages and in Remediation Planner fix panels.
