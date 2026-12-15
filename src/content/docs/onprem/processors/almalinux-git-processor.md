---
title: "AlmaLinux OSV advisory database"
nav: "AlmaLinux"
description: "Imports AlmaLinux errata (ALSA advisories) in OSV form: affected RPM packages and fixed versions per AlmaLinux release."
order: 303
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://github.com/AlmaLinux/osv-database"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "15 3 * * *"
rawEndpoint: "none"
---
This processor imports AlmaLinux's errata (ALSA advisories), so you can tell whether an AlmaLinux host has the RPM build that fixes a CVE. Upstream CVE records cannot tell you that.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `almalinux-git-processor` |
| Image | `go-processors:almalinux-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `15 3 * * *` UTC, daily at 03:15 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

AlmaLinux publishes its security errata as OSV JSON in [AlmaLinux/osv-database](https://github.com/AlmaLinux/osv-database). There is one `ALSA-YYYY:NNNN.json` file per advisory under `advisories/`, covering AlmaLinux 8, 9 and later. Advisories follow Red Hat's errata, so new files appear on most working days, and the corpus is several thousand advisories.

The processor clones the repository at run time into `/data`, so it needs outbound HTTPS to `github.com`. The image ships with a copy under `/data`. On onprem-k3s, `/data` is an empty per-run volume that hides that copy, so each run makes a fresh shallow clone.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists AlmaLinux under vendor terms with redistribution generally permitted and attribution required. Check the publisher's terms for the exact wording. Advisory text, references, severities and version ranges are passed through tagged with source `almalinux`. Vulnesis derives the extra CVSS v4.0 estimate and the AI inferences. If you redistribute API output, keep AlmaLinux attributed.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` (`ALSA-…`), or the first `CVE-*` in `aliases` | record identifier; `x_dataSource` = `almalinux` | `/v2/vuln/{identifier}` |
| `related`, `aliases`, `upstream` | `aliases` | most `/v2/vuln/{identifier}/*` routes |
| `summary`, `details` | `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `severity[].score` | `containers.cna.metrics` | `/v2/vuln/{identifier}` |
| `affected[].package.ecosystem`, `name` | `affected[].vendor`, `packageName` | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].events` (`introduced`, `fixed`) | `versions[].version`, `lessThan`, `status` | `/v2/vuln/{identifier}/affected`, `/fixes/registry` |
| `references[].url` | `containers.cna.references`; errata links matched as distribution patches | `/v2/vuln/{identifier}`, `/fixes/distributions` |
| `published`, `modified`, `withdrawn` | `cveMetadata.datePublished`, `dateUpdated`, `state` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Only files named `ALSA-*.json` are read.
- If `aliases` names a CVE, the record is filed under that CVE. AlmaLinux usually lists its CVEs in `related`. Then the record is filed under the ALSA id, and each related CVE becomes an alias of it.
- Malicious-package records are skipped, and records with no id and no CVE alias are skipped.
- A `withdrawn` advisory is kept with `state` `REJECTED`, and its `datePublished` becomes the withdrawal date.
- The processor records which advisory files it has seen and skips unchanged ones. If the HEAD has not moved since the last good run, the run exits early. A run with errors leaves the marker alone so the next run retries.
- When AI enrichment is on (`AI_GATEWAY_URL` and `CF_AIG_TOKEN` set, and the Cloudflare AI switch on), records get CWE, ATT&CK and tree-sitter inference. Without AI those fields stay empty.
- Shortcoming: an advisory filed under its ALSA id does not show up in `/v2/vuln/{CVE}/fixes/distributions` for a CVE lookup, because that route reads rows keyed by the CVE. Query the ALSA id, or follow the CVE's `aliases`.
- Shortcoming: the package ecosystem is per release (`AlmaLinux:8`, `AlmaLinux:9`), and versions are RPM `epoch:version-release` strings. Compare them as RPM versions, not semver.

## API endpoints

- `/v2/vuln/{identifier}`: a CVE JSON 5 record with `x_dataSource` `almalinux`. Look it up by ALSA id or by the CVE it is filed under.
- `/v2/vuln/{identifier}/affected` and `/fixes/registry`: AlmaLinux packages and fixed builds.
- `/v2/vuln/{identifier}/fixes/distributions` with `distro=almalinux`: errata links whose URL carries the ALSA id.
- `/v2/vuln/{identifier}/remediation-plan` and `/timeline` use the same rows.

**Raw endpoint:** none. Upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended: `15 3 * * *` (daily). Errata land most days, and the published schedule is already right. Running more often only helps if you need same-day errata. A run with no upstream change exits after the clone.

To change it in a fork of onprem-k3s, edit where your fork renders the processor CronJobs. onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler. Runs never overlap: a run still in progress blocks the next.

## Hardware

The published CPU and memory fit. The memory limit is hard, and the Go heap is capped at 80% of it. Scratch disk is a shallow clone of tens of megabytes in a writable `/data`, plus `/tmp`. The first run stores several thousand advisories. Daily runs touch tens of files.

## Depends on and feeds

- No processor needs to run first. CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) are what the ALSA aliases resolve to.
- [Rocky Linux](/onprem/processors/rocky-linux-json-processor/) and [Red Hat CSAF](/onprem/processors/redhat-csaf-processor/) describe the same RHEL-family fixes under their own distros.

## Use cases

- Decide whether an AlmaLinux host or image is patched for a CVE, using the RPM build the errata name.
- `vulnesis vdb fixes` with `VULNESIS_API_URL` set to your vdb-api lists AlmaLinux fixes beside the other distributions. `vulnesis vdb remediation plan` uses them for an AlmaLinux `os` context.
