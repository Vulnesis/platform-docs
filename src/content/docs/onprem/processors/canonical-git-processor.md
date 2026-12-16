---
title: "Ubuntu Security Notices (Canonical)"
nav: "Ubuntu USN"
description: "Ubuntu Security Notices in OSV form: per-release deb package names and fixed versions for every supported Ubuntu and Ubuntu Pro release."
order: 307
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://github.com/canonical/ubuntu-security-notices"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 3 * * *"
rawEndpoint: "none"
---
`canonical-git-processor` loads Canonical's Ubuntu Security Notices (USN) so the VDB can say which Ubuntu package version fixes an issue on each Ubuntu release, including Ubuntu Pro (ESM) and FIPS streams.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `canonical-git-processor` |
| Image | `go-processors:canonical-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `30 3 * * *` UTC, daily at 03:30 |
| CPU and memory | 1 vCPU, 7 GiB (request and limit) |
| Run time | about 120 min expected; stopped after 480 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Canonical publishes every USN as an OSV JSON file in the [canonical/ubuntu-security-notices](https://github.com/canonical/ubuntu-security-notices) git repository (`osv/usn/USN-*.json`, 7,000 to 8,000 files), several most weekdays. The OSV `ecosystem` names the release (`Ubuntu:22.04:LTS`, `Ubuntu:Pro:18.04:LTS`).

Egress: `github.com` over HTTPS (git). The image ships a sparse clone of `osv/usn` under `/data`, but onprem-k3s mounts an empty scratch volume there, so every run clones the whole repository again at depth 1. The working tree is over 20 GB, mostly directories the processor does not read.

## Licence and passthrough

The repository is licensed CC BY-SA 4.0. Attribution to Canonical is required, and adapted material must carry the same licence. Notice content is served as published, tagged with source `canonical`. Vulnesis-derived fields are the derived CVSS v4.0 score (provider `VVD`) and, when AI is configured, inferred CWE and ATT&CK mappings. Redistributed API output must keep the attribution and share-alike terms.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` (`USN-NNNN-N`) | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `upstream[]`, `related[]`, `aliases[]` | `aliases`, CVE links in `cveAliases` | `/v2/vuln/{identifier}/affected`, `/v2/canonical/archive/{month}` |
| `summary`, `details` | `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `affected[].package.ecosystem` | `vendor` | `/v2/vuln/{identifier}/affected` |
| `affected[].package.name`, `purl` | `packageName`, `purl` | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].events` (`introduced`, `fixed`) | `versions[]` (`version`, `lessThan`, `status`) | `/v2/vuln/{identifier}/affected` |
| `references[].url` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `published`, `modified` | `datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The record id is the USN id unless the notice carries a plain `CVE-` alias; current notices do not, so records sit under `USN-` ids.
- `upstream[]` and `related[]` ids become aliases. Canonical writes them as `UBUNTU-CVE-YYYY-NNNN`; the Canonical archive route strips the prefix to show `cveAliases`.
- Canonical's own priority label (severity type `Ubuntu`) is dropped. A CVSS vector is kept only when the notice has one, which is rare.
- Files unchanged since the last run are skipped.
- Withdrawn notices are stored with state `REJECTED`.
- With the LLM gateway configured ([Bring your own AI](/onprem/components/ai/)), stored notices are sent for CWE, ATT&CK and affected-version inference.
- If any file fails, the repository position is not saved, so the next run walks the repository again.
- Shortcoming: in a recent sample, about seven in ten notices listed no CVE in `upstream[]` at all, so many USN records have no machine-readable CVE link.
- Shortcoming: versions are deb versions per release and only meaningful with the release in `vendor`; there is no single cross-release range.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `x_dataSource` `canonical` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected` and `/affected-packages`: per-release packages and fixed versions; `/fixes/distributions` lists it as `distro=ubuntu`.
- `/v2/vuln/{identifier}/remediation-plan`: Canonical counts as an authoritative distribution source.
- `/v2/canonical/archives` and `/v2/canonical/archive/{month}`: notices by month.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended `30 3 * * *`: one run a day catches the day's notices, and the published schedule is already right. Each run clones the whole repository before it checks whether anything changed, so running more often costs a full download each time. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (it has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or in your own scheduler. Runs never overlap. An unchanged repository exits after the clone.

## Hardware

The published resources fit. The scratch volume at `/data` needs at least 30 GB free for the full clone, and the network transfer per run is several GB. Writable `/tmp` and `/data` are required. Expect around ten thousand records, plus alias placeholders.

## Depends on and feeds

No prerequisites. Ubuntu fixes complement the CVE records from [NVD](/onprem/processors/nist-nvd-recent-json-processor/) and [OSV](/onprem/processors/osv-json-processor/); the remediation plan combines them.

## Use cases

- Answer "which Ubuntu package version fixes this" with `vulnesis vdb fixes` and `vulnesis vdb affected` pointed at your vdb-api with `VULNESIS_API_URL`.
- Remediation plans (`vulnesis vdb remediation plan`, `vulnesis triage`) that prefer Canonical's advisory for Ubuntu hosts and images.
- In Vulnesis's hosted Resolve Platform, the same data fills the vulnerability page's distribution fixes.
