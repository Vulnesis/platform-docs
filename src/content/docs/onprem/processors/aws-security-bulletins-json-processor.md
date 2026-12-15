---
title: "AWS Security Bulletins"
nav: "AWS bulletins"
description: "Loads AWS service-level security bulletins (AWS-YYYY-NNN) with their CVE and GHSA aliases, the AWS services named, and CRIT cloud-resource records."
order: 505
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://aws.amazon.com/security/security-bulletins/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 13 * * *"
rawEndpoint: "none"
---
`aws-security-bulletins-json-processor` loads AWS's service-level security bulletins (Bedrock, EKS, RDS, Lambda, FreeRTOS and others) keyed by the bulletin id, links them to the CVEs and GitHub advisories they name, and publishes CRIT records describing which AWS resource types are affected and how the fix reaches them.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `aws-security-bulletins-json-processor` |
| Image | `go-processors:aws-security-bulletins-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 13 * * *` UTC, daily at 13:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

AWS publishes [security bulletins](https://aws.amazon.com/security/security-bulletins/) as web pages, discoverable through a public JSON directory API (`aws.amazon.com/api/dirs/items/search`, directory `security-bulletins`). The processor reads the whole list in one call (about 160 bulletins) and then fetches each bulletin page. AWS adds a few bulletins a month. Amazon Linux package advisories are a different feed, handled by [alas-rss-processor](/onprem/processors/alas-rss-processor/).

Outbound host: `aws.amazon.com` (HTTPS). Nothing is cloned.

## Licence and passthrough

The bulletins are published on aws.amazon.com under the AWS Site Terms; no redistribution licence is stated and the source is not listed in the Vulnesis licensing appendix, so check the publisher's terms. Bulletin text is stored as published and tagged with the source `aws-security-bulletins`. Vulnesis-derived: the AWS service list (matched from the text), and every CRIT field (service and resource type, fix propagation, VEX status, confidence).

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `item.name` (`AWS-2025-013`, or a text slug for old bulletins) | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| CVE and GHSA ids found in the page body | `aliases` | `/v2/info/{identifier}` |
| Page heading (else `bulletinSubject`) | `containers.cna.title` | `/v2/vuln/{identifier}` |
| "Publication Date" in the body (else `item.dateCreated`) | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| Body text (1,200 characters) and "Resolution" paragraph | `descriptions` | `/v2/vuln/{identifier}/advisories` |
| `bulletinSubjectUrl` and filtered body links | `references` | `/v2/vuln/{identifier}/advisories` |
| Services named in title and body | CRIT `provider` `aws`, `service`, `resource_type` | `/v2/crit/lookup` |
| "Resolution" wording, "Content Type" (Important / Informational) | CRIT `fix_propagation`, `vex_status` | `/v2/crit/lookup` |

## Processing conditions and source shortcomings

- The primary id is the AWS bulletin id, not a CVE. CVEs and GHSA ids found in the body are recorded as aliases of the bulletin. A CVE id that no other source holds resolves to the bulletin; when the CVE has records of its own, look the bulletin up by its AWS id.
- Each bulletin is hashed from its id, update time and page content; unchanged bulletins are skipped after the page is fetched.
- A bulletin that only concerns Amazon Linux packages is stored but gets no CRIT record, to avoid double counting with the Amazon Linux feeds.
- CRIT fix propagation is read from the wording ("no customer action is required" gives automatic; "replace all worker nodes" gives rebuild and redeploy; "rotate credentials" gives credential rotation; otherwise version update). Records naming no known service are queued for [CRIT inference](/onprem/processors/crit-inference-processor/).
- No CVSS score, CWE or affected-version rows are written: the bulletins carry none in structured form. AWS's Important or Informational label is kept only in the stored raw record, so severity is empty in the API.
- If the list ever exceeds 2,000 items the processor warns and reads only the first 2,000.

## API endpoints

- `/v2/vuln/{identifier}` and `/v2/info/{identifier}` for the bulletin id (per-source record `aws-security-bulletins`), with its CVE and GHSA ids in `aliases`.
- `/v2/vuln/{identifier}/advisories`: bulletin text, resolution and links.
- `/v2/aws/archives` and `/v2/aws/archive/{month}`: bulletins listed by month beside Amazon Linux advisories.
- `/v2/crit/lookup` and `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `aws`.

**Raw endpoint:** none: each parsed bulletin is archived to the object store as JSON but not served by the API.

## Scheduling

Recommended: `0 13 * * *` (daily, 13:00 UTC), the published schedule. AWS publishes during US business hours and a daily run catches a bulletin within a day. Each run fetches every bulletin page (about 160 small pages, four at a time), so running hourly would multiply that for little benefit.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit. No scratch disk beyond writable `/tmp`. Network volume is a few tens of megabytes per run. Database growth is about one record per bulletin plus aliases and CRIT records: hundreds in total.

## Depends on and feeds

No prerequisites. Aliased CVEs resolve to full CVE content when [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) have run; CRIT publication also uses the canonical CVE date from them. Unmatched bulletins feed [crit-inference-processor](/onprem/processors/crit-inference-processor/). [alas-rss-processor](/onprem/processors/alas-rss-processor/) supplies the Amazon Linux half of `/v2/aws/archives`.

## Use cases

- See whether a CVE affects a managed AWS service and whether AWS fixed it for you or you must act, through `/v2/crit/lookup`.
- Read the bulletin text for a CVE with `vulnesis vdb vuln` or `vulnesis vdb advisories`, the CLI pointed at your vdb-api with `VULNESIS_API_URL`.
