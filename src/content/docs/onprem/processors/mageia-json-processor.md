---
title: "Mageia security advisories (MGASA)"
nav: "Mageia"
description: "Mageia MGASA security advisories in OSV form, stored as MAGEIA-YYYY-N records with affected RPM packages, fixed versions and CVE aliases."
order: 311
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://advisories.mageia.org/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 */6 * * *"
rawEndpoint: "none"
---
`mageia-json-processor` loads Mageia's security advisories so the VDB knows which Mageia package release fixes which CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `mageia-json-processor` |
| Image | `go-processors:mageia-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 7 * * THU` UTC, weekly on Thursday at 07:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Mageia publishes its advisories at [advisories.mageia.org](https://advisories.mageia.org/): an index (`vulns.json`) and one OSV JSON file per advisory (`/{ID}.json`). Security advisories are `MGASA-YYYY-NNNN`; bug-fix advisories (`MGAA-`) are listed elsewhere and not ingested. Mageia issues security advisories a few times a week, several thousand in total since 2012.

Egress: `advisories.mageia.org` over HTTPS. No git clone.

## Licence and passthrough

Mageia does not state a redistribution licence for the advisory files; check the publisher's terms. Advisory content is served as published, tagged with source `mageia`, with a link to the advisory page. The `MAGEIA-YYYY-N` identifier and its `GCVE-110-MAGEIA-YYYY-N` twin are Vulnesis-minted. Attribute Mageia and keep the advisory link when redistributing API output.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` (`MGASA-2026-0057`) | `cveMetadata.cveId` (`MAGEIA-2026-57`) | `/v2/vuln/{identifier}` |
| `related[]` (CVE ids) | `aliases` | `/v2/vuln/{identifier}/affected` |
| `summary` | `title` | `/v2/vuln/{identifier}` |
| `details` (else `summary`) | `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `affected[].package.ecosystem` (`Mageia:9`) | `vendor` (`Mageia`) | `/v2/vuln/{identifier}/affected` |
| `affected[].package.name` | `packageName`, `product` | `/v2/vuln/{identifier}/affected` |
| `ranges[].events` `introduced`, `fixed` | `versions[]` with `status` `affected`, `unaffected` | `/v2/vuln/{identifier}/affected` |
| `references[]` plus the advisory page | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `published`, `modified` | `datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Only `MGASA-` entries are processed; duplicates in the index are dropped.
- A scheduled run takes index entries modified in the last 48 hours. With `--backfill`, it takes every entry.
- An advisory id already stored is skipped. A later revision of a stored advisory is therefore not picked up, even though the 48-hour window finds it.
- A run exits early when the previous run finished less than 24 hours ago.
- `fixed` becomes an unaffected version and `introduced` an affected one. The release number in `ecosystem` is not kept on the version; when Mageia gives a purl it is stored as the `collectionURL`.
- Nothing is sent to AI.
- Shortcoming: Mageia's ids repeat across advisory types (`MGASA-2014-0121` and `MGAA-2014-0121`), which is why bug-fix advisories are excluded.
- Shortcoming: because the release is only in the ecosystem string, a fixed version for Mageia 8 and one for Mageia 9 sit side by side under one package. Read `collectionURL` to tell them apart.

## API endpoints

- `/v2/vuln/{identifier}` with a `MAGEIA-` id: the record, `x_dataSource` `mageia`.
- `/v2/vuln/{identifier}/affected` and `/affected-packages`: packages and fixed versions.
- `/v2/vuln/{identifier}/remediation-plan`: Mageia counts as a distribution source.
- `/v2/gcve/{year}/{month}`: the `GCVE-110-MAGEIA-` issuances.
- Mageia is not one of the `distro` values of `/v2/vuln/{identifier}/fixes/distributions`, so its fixes do not appear there.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended `0 */6 * * *`. The published weekly schedule only sees advisories modified in the 48 hours before each run and loses the other five days. The 24-hour freshness check also skips a daily run that starts a few minutes short of 24 hours after the last one finished. Running every six hours makes a real run happen every 24 to 30 hours, inside the 48-hour window; the skipped runs cost one database query. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (it has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or in your own scheduler. Runs never overlap.

A fresh install loads only the last 48 hours. To load history, run the image once with the `--backfill` argument, for example as a one-off Job copied from the CronJob with that argument added. Rerunning it is safe: stored advisories are skipped.

## Hardware

The published CPU and memory fit. A scheduled run downloads the index (a few MB) and a few advisory files. A backfill downloads several thousand small files. Writable `/tmp` is enough. Database growth is one record per advisory, several thousand in total.

## Depends on and feeds

No prerequisites. CVE aliases join these records to CVE data from [NVD](/onprem/processors/nist-nvd-recent-json-processor/) and [OSV](/onprem/processors/osv-json-processor/). [gcve-github-publisher](/onprem/processors/gcve-github-publisher/) and [gcve-review-sweeper](/onprem/processors/gcve-review-sweeper/) act on the GCVE issuances it writes.

## Use cases

- Check whether a Mageia package build is fixed for a CVE with `vulnesis vdb affected` against your vdb-api (`VULNESIS_API_URL`).
- Distribution context in `vulnesis vdb remediation plan` and `vulnesis triage` for Mageia hosts.
