---
title: "FSTEC BDU, Russian Data Bank of Threats and Vulnerabilities"
nav: "FSTEC BDU"
description: "Imports Russia's FSTEC BDU records, keyed on BDU ids, with their CVSS vectors, CWE and CVE or GHSA cross-references."
order: 113
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://helga.circl.lu/vulnerability-lookup/FSTEC-Dump"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 4 * * *"
rawEndpoint: "none"
---
`fstec-git-processor` loads the FSTEC BDU, Russia's national vulnerability database, giving you `BDU:` identifiers, an independent CVSS opinion and cross-references to CVE and GHSA ids.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `fstec-git-processor` |
| Image | `go-processors:fstec-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 4 * * *` UTC, daily at 04:00 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The BDU is published by Russia's Federal Service for Technical and Export Control at [bdu.fstec.ru](https://bdu.fstec.ru/). The processor reads CIRCL's git mirror, [FSTEC-Dump](https://helga.circl.lu/vulnerability-lookup/FSTEC-Dump), which holds one JSON file per advisory (about 104,000 in December 2026, from 2011 on) with Russian field names and Russian text. The mirror has not committed since March 2026, so the data is frozen at that point.

The scratch volume is the work directory. The first run starts from the copy of the mirror built into the image and then pulls; later runs pull. The only outbound host is `helga.circl.lu`.

## Licence and passthrough

The BDU is a Russian government publication; the [licensing appendix](/vdb-api/sources/licensing/) lists it as "government restricted". Records are served as-is, tagged with source `fstec`; the Vulnesis enrichment container is Vulnesis-derived. Check the publisher's terms and your own compliance position before redistributing API output that contains BDU records.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `Идентификатор` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `Наименование уязвимости` | `containers.cna.title`, `descriptions[]` (`lang` `ru`) | `/v2/vuln/{identifier}` |
| `Описание уязвимости` | `containers.cna.descriptions[]` | `/v2/vuln/{identifier}` |
| `Состояние уязвимости` | `cveMetadata.state` | `/v2/vuln/{identifier}` |
| `Дата публикации`, `Дата последнего обновления` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| `CVSS 2.0`, `CVSS 3.0`, `CVSS 4.0` with scores from `Уровень опасности уязвимости` | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `Тип ошибки CWE`, `Описание ошибки CWE` | `containers.cna.problemTypes[]` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/cwe-guidance` |
| `Вендор ПО`, `Название ПО` | `vendor`, `product` | `/v2/vuln/{identifier}/affected` |
| `Ссылки на источники`, `Возможные меры по устранению` | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| `Идентификаторы других систем описаний уязвимости` | aliases (CVE and GHSA ids) | `/v2/info/{identifier}`, `/v2/inputs/resolve` |

## Processing conditions and source shortcomings

- The BDU id is the primary id; CVE and GHSA ids found in the cross-reference field become aliases.
- States `Устарела`, `Архивная` and `Удалена` map to `REJECTED`; anything else is `PUBLISHED`.
- Scores are parsed from the Russian severity sentence, converting the decimal comma. A `CVSS:3.0` vector is kept as v3.0, any other v3 vector as v3.1.
- Each run compares every file's hash with the stored one and stores only files that differ, newest advisory first, then the backlog. Each file is written in its own transaction with up to three attempts.
- The mirror's commit is recorded only when no file is left and none failed, and an unchanged recorded commit ends the run at once. A run that reaches its soft deadline reports truncated with the number of files left, and the next run continues with them.
- No AI enrichment runs for this source.
- `Версия ПО` (affected versions) and `Наличие эксплойта` (exploit availability) are not mapped, so BDU rows carry vendor and product with no version ranges and never match a package version in a scan.
- All text is Russian, and the mirror is the only path in, so the feed is only as fresh as CIRCL's copy.

## API endpoints

- `/v2/vuln/{identifier}` with a `BDU:` id returns the record; the Vulnesis container carries `x_dataSource` `fstec`.
- `/v2/info/{identifier}` lists `fstec` and the aliases.
- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/cwe-guidance` use its vendor, product and CWE.

**Raw endpoint:** none: advisory files that produced writes are archived to the object store but not served by the API.

## Scheduling

Recommended `0 4 * * *` (UTC), the published schedule: each run stores about 1,800 advisories in its time and the next continues, so a daily run clears a backlog quickly, and once nothing is left an unchanged mirror exits after the pull. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit steady-state runs. Writable `/tmp` and the scratch volume need room for a working copy of about 83,000 small files. A new install stores the BDU over successive daily runs, about 1,800 advisories each, until every file is stored. It adds about 104,000 records.

## Depends on and feeds

No prerequisites. Its aliases link BDU records to [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [GHSA](/onprem/processors/ghsa-git-processor/) records.

## Use cases

- Resolve a `BDU:` id from a Russian-market report to its CVEs with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Compare FSTEC's CVSS vectors with other sources' for the same CVE, including CVEs NVD left unscored.
