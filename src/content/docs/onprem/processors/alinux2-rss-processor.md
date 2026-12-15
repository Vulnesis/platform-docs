---
title: "Alibaba Cloud Linux 2 security advisories"
nav: "Alibaba Cloud Linux 2"
description: "Imports Alibaba Cloud Linux 2 advisories (ALINUX2-SA, HOTFIX-BA) from its updateinfo XML: CVEs, CVSS 3 vectors and affected source packages."
order: 302
group: "Linux distributions"
sources: ["processors.json@20b53560", "http://mirrors.aliyun.com/alinux/cve/alinux2.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 7 * * FRI"
rawEndpoint: "none"
---
This processor imports Alibaba Cloud Linux 2 security advisories, so a CVE found on an Alibaba Cloud instance links to the Alibaba advisory that fixes it. Alibaba backports fixes, so an upstream fixed version does not tell you whether these hosts are patched. This feed does.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `alinux2-rss-processor` |
| Image | `go-processors:alinux2-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 7 * * FRI` UTC, weekly on Friday at 07:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Alibaba Cloud publishes one YUM updateinfo XML document for Alibaba Cloud Linux 2 at `http://mirrors.aliyun.com/alinux/cve/alinux2.xml`. Despite the task name, it is not RSS. The document holds every advisory: about 600 in late 2026, most `ALINUX2-SA-YYYY:NNNN` and some `HOTFIX-BA-YYYY:NNNN` kernel hotfixes, at about 5 MB. Alibaba Cloud Linux 2 reached end of life in December 2024, and the feed now changes a few times a year. There is no Alibaba Cloud Linux 3 feed at this location.

The only outbound host is `mirrors.aliyun.com`, fetched over plain HTTP (port 80). Nothing is cloned.

## Licence and passthrough

The feed is a public package-repository document with no licence statement, and the [licensing appendix](/vdb-api/sources/licensing/) does not list it. Check Alibaba Cloud's terms before you redistribute. Advisory text, severities, CVSS vectors and package names are passed through tagged with source `alibaba-cloud`. Nothing in the record is Vulnesis-derived except the CVE reference links. If you redistribute API output, attribute Alibaba Cloud.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` | record identifier; `x_dataSource` = `alibaba-cloud` | `/v2/vuln/{identifier}` |
| `title`, `description` | `containers.cna.title`, `descriptions` | `/v2/vuln/{identifier}` |
| `reference type="cve" id` | `aliases`; one `cve.mitre.org` reference each | `/v2/vuln/{identifier}/*`, `/v2/alibaba/archive/{month}` |
| `reference … cvss3` | `containers.cna.metrics` (`cvssV3_1` or `cvssV3_0`) | `/v2/vuln/{identifier}` |
| `severity` | `containers.cna.metrics` other entry of type `alinux2-severity` | `/v2/vuln/{identifier}` |
| `pkglist` package `name` (source RPM preferred) | `affected[].packageName`, vendor `Alibaba Cloud` | `/v2/vuln/{identifier}/affected` |
| `reference type="ALINUX2-SA" href` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `issued date`, `updated timestamp` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- There is one record per advisory, filed under the Alibaba id, with `state` `PUBLISHED`. Advisories with an empty id are skipped.
- When the package list has `arch="src"` entries, only those source package names are kept. Otherwise every unique binary name is kept.
- A CVSS 3 vector with an unknown version is dropped.
- The processor keeps a hash of each advisory's id, dates and description and skips unchanged advisories. Once caught up, a run stores nothing.
- A feed that cannot be fetched or parsed after three attempts fails the run, and the body is not kept for inspection.
- The processor makes no AI calls.
- Shortcoming: package versions and releases in `pkglist` are not stored, so the API names the affected package but not the fixed build.
- Shortcoming: the feed is fetched over unencrypted HTTP, so it can be tampered with in transit. If your egress policy requires TLS, this processor cannot meet it.
- Shortcoming: records are filed under the Alibaba id, and the vendor `Alibaba Cloud` is not a recognised distribution. They do not appear in `/v2/vuln/{CVE}/fixes/distributions`. Use the CVE's `aliases` or the Alibaba archive routes.

## API endpoints

- `/v2/vuln/{identifier}` with an `ALINUX2-SA-…` or `HOTFIX-BA-…` id: CVE JSON 5 record with `x_dataSource` `alibaba-cloud`. The advisory id is in the `aliases` of each CVE it fixes.
- `/v2/vuln/{identifier}/affected`: affected source packages, `collectionURL` `Alibaba Cloud Linux 2.1903`.
- `/v2/alibaba/archives` and `/v2/alibaba/archive/{month}`: the advisories by month.

**Raw endpoint:** none. Each stored advisory is archived to the object store as JSON but not served by the API.

## Scheduling

Recommended: `0 7 * * FRI` (weekly). The distribution is end of life and the feed rarely changes, so the published schedule is already right. Each run downloads the whole 5 MB document. Unchanged advisories are skipped, so extra runs cost bandwidth but no database work.

To change it in a fork of onprem-k3s, edit where your fork renders the processor CronJobs. onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler. Runs never overlap: a run still in progress blocks the next.

## Hardware

The published CPU and memory fit. The document is parsed in memory, well inside the limit. The memory limit is hard, and the Go heap is capped at 80% of it. No scratch disk is needed beyond `/tmp`. The first run stores about 600 advisories with their CVE links. Later runs normally store none.

## Depends on and feeds

- Nothing must run first. CVE aliases resolve to CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) once that has run.
- No other processor consumes this output.

## Use cases

- Confirm whether a CVE on an Alibaba Cloud Linux 2 host has an Alibaba advisory, and its Alibaba severity and CVSS.
- With `VULNESIS_API_URL` set to your vdb-api, `vulnesis vdb vuln` with an `ALINUX2-SA` id returns the advisory, and `vulnesis vdb affected` lists its packages.
