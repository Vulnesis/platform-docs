---
title: "Amazon Linux updateinfo"
nav: "Amazon Linux updateinfo"
description: "The Amazon Linux 2023 and Amazon Linux 2 package builds that fix each CVE, read from the yum repositories' updateinfo metadata."
order: 305
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://cdn.amazonlinux.com/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "50 5 * * *"
rawEndpoint: "none"
---
`amazon-updateinfo-processor` records, per Amazon Linux release, the exact rpm build that fixes each CVE, so an Amazon Linux host is matched against Amazon's backported fixes instead of upstream version numbers.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `amazon-updateinfo-processor` |
| Image | `go-processors:amazon-updateinfo-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `50 5 * * *` UTC, daily at 05:50 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 120 min expected; stopped after 480 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Amazon Linux publishes `repodata/updateinfo.xml.gz` in the core yum repository of each release line on `cdn.amazonlinux.com`. Each `<update>` is an ALAS advisory listing the CVEs it fixes and every package build (name, epoch, version, release, architecture) that carries the fix. The processor reads AL2023 and AL2: it follows the x86_64 mirror list to the repository, reads `repomd.xml` for the file's location and SHA-256, downloads it (about 2 MB compressed, 15 to 19 MB uncompressed) and checks the checksum. New advisories appear most weekdays.

Egress: `cdn.amazonlinux.com` over HTTPS only; a mirror list pointing anywhere else is refused. Nothing is cloned.

## Licence and passthrough

Amazon does not state a licence for repository metadata; ALAS content falls under AWS site terms. The Vulnesis licensing appendix lists Amazon Linux under vendor terms where redistribution is generally permitted with attribution. Check AWS's terms. Package names and fixed builds are served as published, as an Amazon contribution on the CVE record of another source; nothing is Vulnesis-derived. If you redistribute API output, attribute these ranges to Amazon.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `references/reference@id` (CVE) | the CVE record the rows attach to | `/v2/vuln/{identifier}` |
| `pkglist/collection/package@name` | `affected[].packageName`, `product`, vendor `amazon:2023` or `amazon:2` | `/v2/vuln/{identifier}/affected` |
| `package@epoch`, `@version`, `@release` | `versions[].lessThan` (epoch kept when not zero), `version` `0`, `versionType` `rpm` | `/v2/vuln/{identifier}/affected`, `/fixes/registry` |
| package name | purl `pkg:rpm/amazon/<name>` | `/v2/vuln/{identifier}/affected-packages` |

The ALAS id, title and `severity` are not stored by this processor; [`alas-rss-processor`](/onprem/processors/alas-rss-processor/) records the advisories themselves.

## Processing conditions and source shortcomings

- Only `type="security"` updates with at least one CVE reference are used. Source rpms and `-debuginfo` / `-debugsource` builds are dropped (about 79,000 of 265,000 pairs on AL2023).
- When several advisories fix one CVE in one package, the lowest fixed build is kept. Architecture variants collapse to the lowest build per package.
- Each (CVE, package) is rewritten as a unit, so a fix that moves replaces the old range. Pairs whose stored range already matches are skipped.
- A CVE no source holds yet gets an empty placeholder under MITRE for that processor to fill.
- A release whose checksum is unchanged is skipped after two small requests. A body that is not gzip XML with advisories fails that release only. A truncated run is not marked done, and the next run skips what it already wrote.
- Shortcoming: AL2023 non-core repositories, `amazon-linux-extras` topics and Amazon Linux 1 are not covered. CVEs Amazon has not fixed have no row, so they are matched on upstream versions.
- Shortcoming: the kernel dominates (each kernel CVE lists about 25 sub-packages), so per-CVE answers can be long.

## API endpoints

- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/fixes/registry` return the rpm ranges per release line.
- `/v2/cli.sca` uses them: a host package at or past the fixed build is cleared even when the upstream range still covers its version.
- Not in `/v2/vuln/{identifier}/fixes/distributions` (the release-tagged vendor is not recognised there) and not in `/v2/aws/archive/{month}`, which shows `alas-rss-processor` records.

**Raw endpoint:** none: each changed `updateinfo.xml.gz` is archived to the object store but not served by the API.

## Scheduling

Daily matches Amazon's release rhythm, and the published schedule is already right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. In your own orchestration, set it in your scheduler. Runs never overlap. An unchanged release costs two small requests, so running more often costs little.

## Hardware

The published CPU and memory fit; the XML is streamed and reads are capped at 64 MiB compressed and 512 MiB uncompressed. `/tmp` must be writable; no scratch disk is used. Network per changed run is about 4 MB. The first run writes about 219,000 ranges for both releases, at about a dozen database round trips each, and may span several runs; keep the database close to the job.

## Depends on and feeds

- Run [`mitre-cve-json-processor`](/onprem/processors/mitre-cve-json-processor/) first so CVEs attach to full records.
- Pairs with [`alas-rss-processor`](/onprem/processors/alas-rss-processor/) (advisory records) and [`distro-repo-index-processor`](/onprem/processors/distro-repo-index-processor/) (package versions per release).

## Use cases

- `vulnesis scan` against your vdb-api with `VULNESIS_API_URL` stops reporting flaws Amazon has already backported a fix for on AL2023 and AL2 hosts and images.
- `vulnesis vdb affected` names the Amazon build that carries a fix.
- In Vulnesis's hosted Resolve Platform, the same data drives distribution-aware findings for Amazon Linux.
