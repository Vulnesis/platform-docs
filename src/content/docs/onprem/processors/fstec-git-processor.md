---
title: "FSTEC BDU, Russian Data Bank of Threats and Vulnerabilities"
nav: "FSTEC BDU"
description: "Imports Russia's FSTEC BDU records, keyed on BDU ids, with their CVSS vectors, CWE and CVE or GHSA cross-references."
order: 113
group: "Vulnerability records"
sources: ["processors.json@20b53560", "https://helga.circl.lu/vulnerability-lookup/FSTEC-Dump"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 4 * * WED"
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
| Published schedule | `0 4 * * WED` UTC, weekly on Wednesday at 04:00 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The BDU is published by Russia's Federal Service for Technical and Export Control at [bdu.fstec.ru](https://bdu.fstec.ru/). The processor reads CIRCL's git mirror, [FSTEC-Dump](https://helga.circl.lu/vulnerability-lookup/FSTEC-Dump), which holds one JSON file per advisory (about 83,000, from 2011 on) with Russian field names and Russian text. The mirror has not committed since March 2026, so the data is currently frozen at that point.

Each run makes a shallow clone of the mirror into its scratch `/data` directory. The image also carries a copy of the mirror, but a scratch volume mounted on `/data` hides it, so expect a full clone every run. The only outbound host is `helga.circl.lu`.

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
- Files whose content hash is unchanged are skipped. Each file is written in its own transaction with up to three attempts.
- If the mirror's commit equals the one last processed, the run exits at once. The run stops at its soft deadline and still records the commit as processed, so a truncated run is not resumed until the mirror changes.
- No AI enrichment runs for this source.
- Shortcoming: `Версия ПО` (affected versions) and `Наличие эксплойта` (exploit availability) are not mapped, so BDU rows carry vendor and product with no version ranges and never match a package version in a scan.
- Shortcoming: all text is Russian, and the mirror is the only path in, so the feed is only as fresh as CIRCL's copy.

## API endpoints

- `/v2/vuln/{identifier}` with a `BDU:` id returns the record; the Vulnesis container carries `x_dataSource` `fstec`.
- `/v2/info/{identifier}` lists `fstec` and the aliases.
- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/cwe-guidance` use its vendor, product and CWE.

**Raw endpoint:** none: advisory files that produced writes are archived to the object store but not served by the API.

## Scheduling

Recommended `0 4 * * WED` (UTC), the published schedule: the mirror is frozen, and an unchanged mirror exits after the clone. In a fork of onprem-k3s, change it where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit steady-state runs. Writable `/tmp` and `/data` need room for a clone of about 83,000 small files. The first run writes every record and will not finish inside the published expected duration; because a truncated run is marked done, raise the expected duration (and the Job deadline) for the first run, or the database keeps only part of the BDU until the mirror next changes. It adds about 83,000 records.

## Depends on and feeds

No prerequisites. Its aliases link BDU records to [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [GHSA](/onprem/processors/ghsa-git-processor/) records.

## Use cases

- Resolve a `BDU:` id from a Russian-market report to its CVEs with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Compare FSTEC's CVSS vectors with other sources' for the same CVE, including CVEs NVD left unscored.
