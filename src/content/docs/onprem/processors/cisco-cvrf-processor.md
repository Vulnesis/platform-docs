---
title: "Cisco PSIRT security advisories (CVRF)"
nav: "Cisco CVRF"
description: "Imports Cisco PSIRT advisories (cisco-sa-*) from Cisco's CVRF documents, with CVE and Cisco Bug ID aliases, CVSS and affected products."
order: 508
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://sec.cloudapps.cisco.com/security/center/cvrfListing.x"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "20 18 * * *"
rawEndpoint: "none"
---
Imports every Cisco PSIRT security advisory into your VDB, keyed on the Cisco advisory id, so a Cisco customer can go from a CVE or a Cisco Bug ID (`CSCxx12345`) to the Cisco advisory and the products it names.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cisco-cvrf-processor` |
| Image | `go-processors:cisco-cvrf-processor-<commit>` from your registry |
| Acquisition | cvrf |
| Published schedule | `0 11 * * *` UTC, daily at 11:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Cisco's Product Security Incident Response Team publishes each advisory as a CVRF 1.2 XML document. The processor reads the JSON listing that Cisco's Security Center uses for its CVRF page, then fetches each advisory's XML. Cisco publishes on most weekdays, with larger bundles on its scheduled publication dates; the archive holds several thousand advisories.

Outbound host: `sec.cloudapps.cisco.com`. Nothing is cloned; documents are held in memory.

## Licence and passthrough

Cisco advisories are publicly readable under Cisco's website terms. Cisco states that a copy of an advisory that omits its distribution URL is an uncontrolled copy, so keep the advisory URL with any text you pass on. The Vulnesis [licensing appendix](/vdb-api/sources/licensing/) lists Cisco CVRF under vendor terms where redistribution is generally permitted with attribution; check Cisco's terms for your use.

Advisory text, scores and product names are served as published, tagged `cisco`. The CVSS v4.0 score derived from the description text is Vulnesis-derived. If you redistribute API output, keep the Cisco attribution and advisory link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `DocumentTracking/Identification/ID` | `cveMetadata.cveId` (`cisco-sa-*`) | `/v2/cisco/archive/{month}` |
| `Vulnerability/CVE`, `Vulnerability/ID` (Cisco Bug ID) | `x_aliases` on the CVE record | `/v2/vuln/{identifier}` |
| `DocumentTitle` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `DocumentNotes/Note`, `Remediations/Remediation/Description` | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| `CVSSScoreSets/ScoreSetV3` (`BaseScoreV3`, `VectorV3`) | `containers.cna.metrics` | `/v2/vuln/{identifier}` |
| `ProductTree/FullProductName` per `ProductStatuses` | `containers.cna.affected` (`vendor` `Cisco`, `product`) | `/v2/vuln/{identifier}/affected` |
| `DocumentReferences`, `Vulnerability/References`, remediation URLs | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `InitialReleaseDate`, `CurrentReleaseDate` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The listing is hashed. If it has not changed since the last run, the run exits without fetching any advisory.
- When the listing has changed, every advisory XML is downloaded again and hashed; only advisories whose bytes changed are stored.
- An advisory that fails to parse is set aside and recorded by hash, so the same broken document is not retried until Cisco changes it.
- `Draft` status maps to `DRAFT`; everything else is `PUBLISHED`.
- Each CVE and each Cisco Bug ID becomes an alias. A Bug ID that no other source knows gets a bare placeholder record under `cisco` with no title and no date; exclude these when counting advisories.
- Remediation text is stored as extra descriptions prefixed `[Remediation: <type>]`. Bug tracker links are tagged `issue`, fix and update URLs `patch`.
- A CVSS v4.0 vector derived by keyword rules from the description is added to the metrics with `source` `cisco`, beside Cisco's own CVSS v3 score.
- Shortcoming: affected products are product names with the version embedded (for example a release train), not version ranges, so they do not drive version matching.
- Shortcoming: one advisory often covers many CVEs, and the record is keyed on the advisory, so a CVE query reaches Cisco content through `x_aliases` rather than inline.

## API endpoints

- [`/v2/cisco/archives` and `/v2/cisco/archive/{month}`](/vdb-api/reference/endpoints/) list the advisories by month.
- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): the CVE record lists the `cisco-sa-*` advisory in `x_aliases`; the advisory's own record carries `x_dataSource` `cisco`.
- Looking a `cisco-sa-*` id up directly in [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/), `/affected` or `/advisories` is not reliable today: the API upper-cases the id prefix before the lookup and Cisco ids are stored in lower case. Use the archive routes or follow the alias from the CVE.

**Raw endpoint:** none: upstream XML documents are archived to the object store but not served by the API.

## Scheduling

Recommended `20 18 * * *` (UTC): Cisco publishes during US business hours, so an evening UTC run picks up the same day's advisories. The published schedule (morning UTC) works but lands most advisories a day late. In a fork of onprem-k3s, change the schedule where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler. Runs never overlap in onprem-k3s; enforce the same in your own scheduler. An unchanged listing costs one request, but any change triggers a full re-download, so running much more often than daily mostly adds traffic.

## Hardware

The published CPU and memory fit. Advisories are processed one at a time with a short pause between requests. The first run downloads the whole archive (several thousand documents, tens to a few hundred MB) and may stop at its time budget; later runs continue from the stored hashes. Needs a writable `/tmp`; nothing is written to `/data`. Adds several thousand advisory records plus alias rows.

## Depends on and feeds

- Runs on its own. CVE aliases connect to CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) once those exist.

## Use cases

- Answer "which Cisco advisory covers this CVE or Bug ID" with `vulnesis vdb vuln` or `vulnesis vdb advisories` pointed at your vdb-api through `VULNESIS_API_URL`.
- Review a month of Cisco advisories from the Cisco archive routes.
- In Vulnesis's hosted Resolve Platform, the same data appears in the Lookup advisories view.
