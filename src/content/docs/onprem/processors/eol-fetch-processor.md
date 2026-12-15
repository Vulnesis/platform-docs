---
title: "Vendor lifecycle pages (Virtuozzo, Scientific Linux)"
nav: "Vendor EOL pages"
description: "Scrapes vendor product lifecycle pages that endoflife.date does not cover and adds their release support and end-of-life dates to the VDB."
order: 904
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@20b53560", "https://www.virtuozzo.com/server-docs/product-lifecycle-policy/", "https://scientificlinux.org/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 5 * * *"
rawEndpoint: "none"
---
This processor reads lifecycle tables from vendor web pages for products missing from endoflife.date and stores them in the same shape as [eol-json-processor](/onprem/processors/eol-json-processor/) data, so the EOL routes answer for them too.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `eol-fetch-processor` |
| Image | `go-processors:eol-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 5 * * MON` UTC, weekly on Monday at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Two vendor pages are scraped as HTML:

- [Virtuozzo product lifecycle policy](https://www.virtuozzo.com/server-docs/product-lifecycle-policy/): one table row per product version with end of maintenance and end of life dates, covering Virtuozzo Server and Hybrid Server, Automator, Power Panel, Hybrid Workspace, Control Center, Management Console, and legacy Parallels products (RAS, Virtuozzo Containers, Server Bare Metal, Virtual Automation, Management Console for Containers, Infrastructure Manager).
- [Scientific Linux](https://scientificlinux.org/): the home page's end-of-life announcement for Scientific Linux 7. Releases 5, 6 and 7, their release dates and final point releases are fixed in the processor; only the SL7 end-of-life date is read from the page. The distribution is discontinued, so this rarely changes.

Both pages change a few times a year at most. Outbound hosts: `www.virtuozzo.com` and `scientificlinux.org` (HTTPS), one request each per fetch. Nothing is written to `/data`.

## Licence and passthrough

These are vendor web pages with no stated data licence; dates and product names are facts reproduced from them, but check each vendor's site terms before redistributing. Product slugs, labels, categories, tags and aliases are assigned by Vulnesis (the vendor page only supplies the row label and dates); `links.html` holds the vendor page URL. The API treats these vendor-sourced products as Pro data: below Pro they are left out of lists and searches and counted under `withheld`.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| table row product label (mapped to a fixed slug) | `product.name`, `product.label`, `product.category`, `product.tags`, `product.aliases` | `/v2/eol/products/{product}` |
| page URL | `product.links.html` | `/v2/eol/products/{product}` |
| version column | `release.name`, `release.label` | `/v2/eol/products/{product}/releases/{release}` |
| Virtuozzo "End of Maintenance" date | `release.eoasFrom`, `release.isEoas` | `/v2/eol/products/{product}/releases/{release}` |
| Virtuozzo general availability month | `release.releaseDate` | `/v2/eol/products/{product}/releases/{release}` |
| Virtuozzo end of life date (a trailing `*` marks it tentative) | `release.eolFrom`, `release.isEol` | `/v2/eol/products/{product}/releases/{release}` |
| Scientific Linux 7 end-of-life announcement date | `release.eolFrom` and `release.discontinuedFrom` of release `7` | `/v2/eol/products/{product}/releases/{release}` |

## Processing conditions and source shortcomings

- Virtuozzo rows whose label is not in the processor's fixed product list are logged and skipped, so a product the vendor adds to the page is not picked up until the processor image is updated.
- The Windows and non-Windows rows for Parallels Virtual Automation are merged into one product, with the platform recorded on the Windows releases.
- `is*` flags are computed from the dates on the day of the fetch.
- Each product's releases are replaced as a set on every fetch. A scrape that fails for one vendor is recorded and the other vendor still runs; the run then exits non-zero.
- The processor fetches only when the previous successful fetch finished at least 7 days earlier. Because that time is recorded at the end of a run, the published weekly schedule skips every second week.
- Opinion: no purl or CPE identifiers are produced, so these products are found by name through `/v2/eol/products` but are not matched to SBOM components by identifier.
- Opinion: HTML scraping breaks silently when a vendor redesigns the page; watch for non-zero exits.

## API endpoints

- `/v2/eol/products`, `/v2/eol/products/{product}`, `/v2/eol/products/{product}/releases/{release}`, `/v2/eol/categories` and `/v2/eol/calendar/{month}`, for Pro plans and above.
- EOL status in `/v2/packages/enrichment` and `/v2/cli.sca` where a component resolves to one of these products. See the [endpoint reference](/vdb-api/reference/endpoints/).

**Raw endpoint:** none: each scraped product is archived to the object store as JSON but not served by the API.

## Scheduling

Recommended: `0 5 * * *` (daily). The 7-day freshness skip turns a daily schedule into a fetch about every 8 days, with the other runs exiting after one database read. The published weekly schedule effectively fetches every 14 days.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap. To force a fetch inside the 7-day window, run the image once with the `--force` argument.

## Hardware

The published CPU and memory are far more than needed: two small HTML pages per fetch. No scratch disk beyond `/tmp`. Database footprint is a few dozen products and releases.

## Depends on and feeds

- Independent: no other processor must run first.
- Shares the EOL routes with [eol-json-processor](/onprem/processors/eol-json-processor/), which supplies the large majority of EOL data.

## Use cases

- Track support end dates for Virtuozzo and legacy Parallels virtualisation products and Scientific Linux hosts.
- `vulnesis vdb eol` against your vdb-api (`VULNESIS_API_URL`) returns these products on Pro plans and above.
- In Vulnesis's hosted Resolve Platform, the same records appear in the EOL views for Pro customers.
