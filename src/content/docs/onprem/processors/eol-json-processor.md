---
title: "endoflife.date product lifecycles"
nav: "endoflife.date"
description: "Imports the endoflife.date catalogue of products, release cycles, support and end-of-life dates, and purl/CPE identifiers into the VDB."
order: 905
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@20b53560", "https://endoflife.date/api/v1/products/full"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 * * * *"
rawEndpoint: "none"
---
This processor loads the whole endoflife.date catalogue in one request: every product, its release cycles with LTS, active support, end-of-life and extended support dates, and the purl and CPE identifiers used to match your components to a product.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `eol-json-processor` |
| Image | `go-processors:eol-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 3 * * *` UTC, daily at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[endoflife.date](https://endoflife.date/) is a community project that documents support lifecycles for languages, frameworks, databases, operating systems and appliances (several hundred products). Its v1 API serves the full catalogue as a single JSON document at [`/api/v1/products/full`](https://endoflife.date/api/v1/products/full). Contributors update it continuously as vendors announce releases and dates; individual products change a few times a year.

Outbound host: `endoflife.date` (HTTPS), one request per run, a few megabytes. Nothing is cloned or written to `/data`.

## Licence and passthrough

The endoflife.date project publishes its content under the MIT licence; check the project's repository for the current terms and keep its copyright notice when you redistribute. Product, release and identifier fields are passed through as published. The API keeps the endoflife.date product page in `links.html`, which is also how it tells these products apart from vendor-scraped ones. endoflife.date products are open on every plan.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `name`, `label`, `category`, `tags`, `aliases`, `versionCommand` | same names under `product` | `/v2/eol/products/{product}` |
| `labels.eoas`, `labels.eol`, `labels.eoes`, `labels.discontinued` | `product.labels.*` | `/v2/eol/products/{product}` |
| `links.icon`, `links.html`, `links.releasePolicy` | `product.links.*` | `/v2/eol/products/{product}` |
| `identifiers[].type`, `identifiers[].id` (purl, cpe, repology) | `identifiers[].type`, `identifiers[].identifier` | `/v2/eol/identifiers` |
| `releases[].name`, `codename`, `label`, `releaseDate` | `release.*` | `/v2/eol/products/{product}/releases/{release}` |
| `releases[].isLts`/`ltsFrom`, `isEoas`/`eoasFrom`, `isEol`/`eolFrom`, `isEoes`/`eoesFrom`, `isDiscontinued`/`discontinuedFrom`, `isMaintained` | same names under `release` | `/v2/eol/products/{product}/releases/{release}` |
| `releases[].latest.name`, `.date`, `.link` | `release.latest.*` | `/v2/eol/products/{product}/releases/{release}` |

## Processing conditions and source shortcomings

- Each product is written on its own; a product that fails to store is quarantined to the object store and the rest continue. The run then exits non-zero.
- A product's releases and identifiers are replaced as a set on every run, so a release or identifier removed upstream disappears from the VDB.
- The `is*` flags are stored as endoflife.date computed them on the day of the run; the API does not recompute them from the dates. A release that passes its `eolFrom` date reads as supported until the next successful run.
- The processor skips its fetch when the previous successful run finished less than 24 hours earlier. Because that time is recorded at the end of a run, a daily schedule at the same time each day skips every second day. See Scheduling.
- Opinion: matching depends on upstream identifiers. Many products carry only a generic purl (for example `pkg:generic/...`) or none, so an SBOM component that does not match an identifier gets no EOL answer even when the product is listed.
- Opinion: release names are cycles such as `3.12` or `22`, not full versions; mapping a component version to a cycle is left to the consumer.

## API endpoints

- `/v2/eol/products`, `/v2/eol/products/{product}`, `/v2/eol/products/{product}/releases/{release}`, `/v2/eol/categories`, `/v2/eol/identifiers` and `/v2/eol/calendar/{month}`.
- EOL status in `/v2/packages/enrichment`, `/v2/packages/search`, `/v2/packages/safety-matrix` and `/v2/cli.sca`. See the [endpoint reference](/vdb-api/reference/endpoints/).

**Raw endpoint:** none: each product's upstream JSON is archived to the object store but not served by the API.

## Scheduling

Recommended: `0 * * * *` (hourly). The catalogue changes a few times a week across all products, and the aim is a refresh about once a day so `isEol` flags stay at most a day stale. The published daily schedule fetches only every second day because of the 24-hour freshness skip described above. Running hourly works around it: the processor fetches at the first run 24 hours after the previous fetch finished (about every 25 hours), and every other run exits after one database read.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap. A skipped run costs one database read.

## Hardware

The published CPU and memory fit; the whole catalogue is held in memory during the run. No scratch disk beyond `/tmp`. Network volume is one download of a few megabytes. Database footprint is small: several hundred products, a few thousand release cycles and identifiers, rewritten on each run. First and later runs cost the same.

## Depends on and feeds

- Independent: no other processor must run first.
- [eol-fetch-processor](/onprem/processors/eol-fetch-processor/) adds vendor lifecycle data for products endoflife.date does not cover, through the same API routes.

## Use cases

- Find dependencies and platforms past end of life, or due to reach it this month with `/v2/eol/calendar/{month}`.
- `vulnesis vdb eol` queries these routes against your vdb-api (`VULNESIS_API_URL`), and `vulnesis scan --block-eol` fails a build when a component is end of life.
- In Vulnesis's hosted Resolve Platform, the same data drives the EOL views and Safe Harbour cells.
