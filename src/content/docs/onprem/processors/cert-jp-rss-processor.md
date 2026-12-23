---
title: "JVN iPedia (JVNDB) advisories"
nav: "CERT-JP (JVN)"
description: "Imports JVN iPedia vulnerability entries from JPCERT/CC and IPA, with English and Japanese text, CVSS vectors and CPE vendor and product names."
order: 607
group: "Government and CERT advisories"
sources: ["processors.json@7c297161", "https://jvndb.jvn.jp/en/"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "30 10 * * *"
rawEndpoint: "none"
---
`cert-jp-rss-processor` reads the JVN iPedia (JVNDB) RSS feeds in English and Japanese and adds a `cert-jp` record to every CVE the entries name, with bilingual descriptions, CVSS vectors and affected vendor and product names.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-jp-rss-processor` |
| Image | `go-processors:cert-jp-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `30 10 * * *` UTC, daily at 10:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

JVN iPedia is the Japanese vulnerability database run by IPA and JPCERT/CC. It publishes RDF (RSS 1.0) feeds with security extensions: one feed per year back to 2002, a rolling "recent" feed and a "new" feed, each in an English and a Japanese edition. Entries are added and revised every working day in Japan, and most carry one or more CVE ids. See [jvndb.jvn.jp](https://jvndb.jvn.jp/en/).

Outbound host: `jvndb.jvn.jp` (HTTPS). Nothing is cloned; the feeds are downloaded into memory.

## Licence and passthrough

The Vulnesis licensing appendix lists JVN under "redistribution restrictions apply": JVN asks to be notified when its content is redistributed. Check JVN's terms of use before you pass this content on. Titles, descriptions, CVSS vectors and CPE names are served as published, tagged `cert-jp`. Vulnesis derives a CVSS v4.0 vector from the description text by fixed rules; that metric is the only Vulnesis-derived field. If you redistribute API output that includes `cert-jp` records, the JVN terms travel with them.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE in `sec:references` (`source="CVE"`) | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `sec:identifier` (JVNDB id) | alias of the CVE (single-CVE entries only) | `/v2/vuln/{identifier}`, `/v2/info/{identifier}` `aliases` |
| `title` (English edition) | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description` (English and Japanese) | `descriptions[]` with `lang` `en` and `ja`, `source` `cert-jp` | `/v2/vuln/{identifier}/advisories` |
| `link` | `references[].url` | `/v2/vuln/{identifier}/advisories` |
| `sec:cvss` `vector`, `version` | `metrics[].cvssV2_0`, `cvssV3_0`, `cvssV3_1` | `/v2/vuln/{identifier}` |
| `sec:cpe` `vendor`, `product` (or the CPE string) | `affected[].vendor`, `affected[].product` | `/v2/vuln/{identifier}/affected` |
| `dc:date`, `dcterms:modified` | `datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Entries with no CVE reference are skipped. JVN-only entries (JVNDB ids without a CVE) never reach the API.
- An entry naming several CVEs produces a full record for each CVE with the same text, scores and products. Each CVE has exactly one `cert-jp` record: when several entries list it, the most recently modified one owns the record. The CVEs are not aliased to one another, and the JVNDB id is attached as an alias only when the entry names one CVE.
- The Japanese feed is optional. If it fails to download, new CVEs are stored in English at once, and stored records whose only change would be a missing translation wait for a run that has both languages.
- A scheduled run reads the current year's feed plus the "recent" and "new" feeds. Earlier years are only read when the image is started with `--start-year` (and `--end-year`), which onprem-k3s does not pass.
- The processor records a hash of each English and Japanese feed pair and skips the feeds when none changed. When one changed, each record is compared with a hash of its own entry in both languages, so only edited entries are written again. The current year and the "recent" and "new" feeds are read as one group, because they mostly repeat each other.
- A run that reaches its time limit reports `task.truncated`, and the next run skips what was stored. The feed hashes are recorded only when every record was stored and none was waiting for a translation.
- CVSS entries other than versions 2.0, 3.0 and 3.1 are dropped. CWE labels in `sec:references` and non-CVE references are not stored.
- No AI calls are made, although the manifest passes AI settings to the task.
- `sec:cpe` gives vendor and product only, so `affected` entries from this source have no version ranges and cannot drive a fix lookup.
- Many JVN entries restate an upstream CVE, so the value here is mostly the Japanese text and JVN's own CVSS, not new vulnerabilities.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `containers.adp[].x_dataSource` `cert-jp`. A JVNDB id works as `{identifier}` for single-CVE entries.
- `/v2/info/{identifier}`: `sources[].name` includes `cert-jp`.
- `/v2/vuln/{identifier}/advisories`: English and Japanese `descriptions` and the JVN `references`.
- `/v2/vuln/{identifier}/affected`: vendor and product rows without versions.
- `/v2/search/vulns`: the English text is searchable; `lang=ja` returns the Japanese description with each result. Search does not match Japanese text.

**Raw endpoint:** none: upstream entries are archived to the object store but not served by the API.

## Scheduling

Recommended: `30 10 * * *` (UTC). JVN publishes during Japanese business hours (about 00:00 to 09:00 UTC), so a run at 10:30 UTC picks up the day's entries; the published schedule is already right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. A run against unchanged feeds exits after the download; a changed feed writes only the entries that changed, so more frequent runs are cheap.

## Hardware

The published CPU and memory fit a current-year run. A historic backfill holds two full yearly feeds in memory at once; allow 1 GiB if you run one. No scratch disk is used beyond a writable `/tmp`. Each run downloads six feeds, a few megabytes to a few tens of megabytes. The database gains roughly one record per CVE per year of entries, thousands of records a year.

## Depends on and feeds

No other processor has to run first. The records join the CVE records from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and [nist-nvd-recent-json-processor](/onprem/processors/nist-nvd-recent-json-processor/) under the same CVE id. No other processor consumes this output.

## Use cases

- Give Japanese-speaking teams the official Japanese description beside the English one: `vulnesis vdb advisories <CVE>` with `VULNESIS_API_URL` pointing at your vdb-api.
- Compare JVN's CVSS scoring with NVD and the CNA in `vulnesis vdb vuln <CVE>`.
- In Vulnesis's hosted Resolve Platform, the same descriptions appear in the Lookup advisories view.
