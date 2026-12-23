---
title: "Twilio security advisories"
nav: "Twilio"
description: "Twilio Trust Center security updates and security-related changelog entries, under their CVE or a Vulnesis-minted TWILIO-YYYY-NNNN id."
order: 534
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://security.twilio.com/"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 5 * * TUE"
rawEndpoint: "none"
---
`twilio-fetch-processor` combines Twilio's Trust Center security updates with the security-related entries of Twilio's product changelog, and stores each as a record under its CVE or a minted `TWILIO-` id.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `twilio-fetch-processor` |
| Image | `go-processors:twilio-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 5 * * TUE` UTC, weekly on Tuesday at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Twilio publishes a handful of security updates (vulnerabilities, incidents, general notices) on its [Trust Center](https://security.twilio.com/), an HTML portal with no feed, and product announcements in a [changelog RSS feed](https://www.twilio.com/en-us/changelog.feed.xml). Volume is very low: a few Trust Center items in total and a few security-adjacent changelog entries a month.

Outbound hosts: `security.twilio.com` and `www.twilio.com`. Two requests per run. No scratch files.

## Licence and passthrough

Twilio is not listed in the [licensing appendix](/vdb-api/sources/licensing/), and neither page states a redistribution licence: check the publisher's terms. Text is served as published, tagged `twilio`. Vulnesis-derived parts: the `TWILIO-YYYY-NNNN` identifier and its GCVE issuance, the product guessed from keywords, and the CRIT attribution (service, fix status, fix propagation).

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE in the item, else minted id | `cveMetadata.cveId` (`CVE-...` or `TWILIO-YYYY-NNNN`) | `/v2/vuln/{identifier}` |
| other CVEs and the advisory slug | `x_aliases` | `/v2/vuln/{identifier}` |
| title | `containers.cna.title` | `/v2/vuln/{identifier}` |
| item date (Trust Center) or `<pubDate>` (changelog) | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| body or `<description>` | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| item URL | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| minted id | GCVE issuance `GCVE-110-TWILIO-YYYY-NNNN` | `/v2/gcve/{year}/{month}` |

## Processing conditions and source shortcomings

- If the combined content of both pages is unchanged since the last run, the run ends without writing.
- The Trust Center sits behind bot protection that answers a client claiming to be a browser with HTTP 403, so the processor identifies itself as the Vulnesis crawler, which is served the page. Update cards are read from the page's embedded data (`__NEXT_DATA__`), with the server-rendered cards as a fallback for the older layout; topics Twilio marks hidden are skipped.
- Changelog entries are kept only when the title or description contains a security keyword (security, vulnerability, CVE, certificate, TLS, phishing, authentication, injection and similar).
- An item already stored is matched by its URL and keeps its identifier; `--force` reprocesses without minting a new id.
- Items without a CVE get the next `TWILIO-` sequence number for their year and a GCVE issuance record.
- The published task passes `--emit-crit=true`: each item becomes a cloud resource (CRIT) record under provider `twilio`, with the service picked from product keywords (Authy, SendGrid, Segment, Flex, Messaging, Voice, Verify and others; default `platform`). Fix status is `fixed`, `not_affected` or `under_investigation` from wording in the text.
- No CVSS, CWE or affected versions are stored. A Trust Center item with no parseable date is stored with a zero date.
- The keyword filter admits ordinary announcements (certificate rotations, authentication feature changes) as security records, and the Trust Center's embedded page data has no published schema, so expect a few noisy records.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE or `TWILIO-` id returns the record (`x_dataSource` `twilio`), with `x_crit` when present.
- `/v2/gcve/{year}/{month}` lists minted `TWILIO-` issuances.
- `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `twilio`.

**Raw endpoint:** none: parsed items are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 5 * * TUE`, the published schedule. Twilio posts security updates rarely, and an unchanged run ends after two requests. Daily runs are harmless if you depend heavily on Twilio. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is two small pages. No scratch disk is used. The source adds tens of records over time.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so CVE-keyed items join the CVE's other sources.
- CRIT records are published in the same run; no other processor is needed.

## Use cases

- See whether a Twilio incident needs action on your side (credential rotation, configuration) through the CRIT lookup.
- Look up Twilio advisories by CVE or `TWILIO-` id with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- In Vulnesis's hosted Resolve Platform, the records are found through Lookup search.
