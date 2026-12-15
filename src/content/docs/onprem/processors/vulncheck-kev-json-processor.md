---
title: "VulnCheck KEV"
nav: "VulnCheck KEV"
description: "Loads VulnCheck's KEV index with its exploit (XDB) and reported-exploitation evidence, linked to the CVEs already in your VDB."
order: 703
group: "Known exploited and threat activity"
sources: ["processors.json@20b53560", "https://docs.vulncheck.com/community/vulncheck-kev/introduction"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 */6 * * *"
rawEndpoint: "none"
---
`vulncheck-kev-json-processor` pages through VulnCheck's KEV index and stores each record with its CVEs, CWEs, exploit references and reported-exploitation links. It covers far more exploited CVEs than CISA, and it needs a VulnCheck token.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `vulncheck-kev-json-processor` |
| Image | `go-processors:vulncheck-kev-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 */6 * * *` UTC, every 6 hours from 00:00 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | `VULNCHECK_TOKEN` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[VulnCheck](https://vulncheck.com) publishes its KEV list through an authenticated JSON API at `https://api.vulncheck.com/v3/index/vulncheck-kev`, 1,000 records per page. It is a superset of the CISA catalogue: about 5,000 records, each with evidence (`vulncheck_xdb` exploit entries, `vulncheck_reported_exploitation` URLs, a canary flag). VulnCheck updates it continuously. Your egress allow-list needs `api.vulncheck.com`. Nothing is cloned.

The credential is `VULNCHECK_TOKEN`, a VulnCheck API token (KEV is available to VulnCheck Community accounts). Without it, onprem-k3s creates the CronJob suspended, and `just proc status` names the missing key. If the processor is started without a token, it exits with an error.

## Licence and passthrough

VulnCheck KEV is covered by VulnCheck's own terms, which your account accepts. Vulnesis lists it under "Commercial or membership required". Records are served as VulnCheck published them and tagged `vulncheck`. Vulnesis adds only the link from each record to the CVEs already in your database. Check VulnCheck's terms before redistributing API output that contains VulnCheck records or XDB links.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cve[]` | the identifier; `cveId` | `/v2/vuln/{identifier}/kev` (`vulnCheckKev[]`), `/v2/kev` `source=vulncheck` |
| `vendorProject`, `product`, `vulnerabilityName` | same names | both KEV routes |
| `required_action` | `requiredAction` | both KEV routes |
| `date_added` | `dateAdded` | both KEV routes |
| `knownRansomwareCampaignUse` | `knownRansomwareCampaignUse` | both KEV routes |
| `vulncheck_reported_exploitation[].url`, `date_added` | `reportedExploitations` | `/v2/vuln/{identifier}/kev`, `/v2/vuln/{identifier}/sightings` |
| `vulncheck_xdb[].xdb_id`, `xdb_url`, `exploit_type` | `xdbEntries` | `/v2/vuln/{identifier}/kev`; `/v2/exploits` `source=vulncheck-xdb` |
| `reported_exploited_by_vulncheck_canaries` | stored as 1 or 0, not returned | |
| `cwes`, `shortDescription` | stored | |

## Processing conditions and source shortcomings

- The whole index is fetched before anything is written. If the content hash matches the last complete run, the run exits without writing. A run that is cut short or has errors records no hash, so the next run cannot skip.
- Three consecutive page failures abort the run. Each page is retried for up to five minutes.
- A record is keyed by vendor, product and vulnerability name, not by CVE. One record can name several CVEs or none.
- A CVE is linked only if some other processor has already stored that CVE. Links that were missed are added on a later run that writes, which happens only after the index changes.
- Upstream `dueDate`, `cisa_date_added` and `updated_at` are not stored, so VulnCheck rows have no due date.
- Shortcoming: VulnCheck adds many records that CISA has not confirmed, and some cite only a single public report. Weight `reportedExploitations` by its sources.
- Shortcoming: `/v2/triage` reads only the CISA, ENISA and Vulnetix catalogues. `kevSource=vulncheck` matches nothing there, and `inKev` ignores VulnCheck.

## API endpoints

- `/v2/kev` with `source=vulncheck`, and in the default listing.
- `/v2/vuln/{identifier}/kev`: `vulnCheckKev[]` with `kevId`, `reportedExploitations`, `xdbEntries`, plus `inVulnCheckKev` and `inKev`.
- `/v2/vuln/{identifier}/sightings`: VulnCheck reported-exploitation lane.
- `/v2/exploits` (`source=vulncheck-xdb`) and `/v2/exploit-trends`.
- The CLI's SCA enrichment KEV flags.

**Raw endpoint:** none. Each record is archived to the object store, but the API does not serve it. `GET /v2/raw/sources` lists `vulncheck-kev` as a bundle archive, but no processor writes that archive.

## Scheduling

Recommended: `0 */6 * * *`, the published schedule. The index changes several times a day, and when nothing has changed a run costs the download (about five pages) and a hash comparison. Running more often adds API calls against your VulnCheck quota.

To change the schedule in a fork of onprem-k3s, edit it where your fork renders the processor CronJobs. onprem-k3s has no per-task schedule, and `PROCESSORS_DISABLED` only turns tasks off. In your own orchestration, set it in your scheduler. Runs never overlap. A run stops starting new work near its expected duration and finishes on the next run.

## Hardware

The published memory fits: the full index is held in memory, typically tens of megabytes. Only writable `/tmp` is needed. Each run downloads the whole index. The first run writes about 5,000 records plus tens of thousands of CVE, CWE, exploit and report links. Later runs either skip or rewrite the same rows.

## Depends on and feeds

- Run CVE record processors first, such as [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) or the NVD processors. Otherwise records stay unlinked.
- Feeds [summary-processor](/onprem/processors/summary-processor/) (exploit trends and VulnCheck XDB counts).
- [vulnetix-kev-processor](/onprem/processors/vulnetix-kev-processor/) does not treat VulnCheck as an authority and does not exclude CVEs that VulnCheck lists.

## Use cases

- Wider exploited-in-the-wild coverage in `vulnesis scan` SCA enrichment against your API (`VULNESIS_API_URL`), for CVEs that CISA never lists.
- Exploit evidence for triage: `vulnesis vdb kev get` and `vulnesis vdb exploits` show XDB exploit references and reported-exploitation links.
