---
title: "Broadcom VMware security advisories (VMSA) and Tanzu"
nav: "Broadcom VMware"
description: "Loads VMware Security Advisories (VMSA) from VMware's public GitHub repository, Tanzu stemcell and buildpack CVE links, and CRIT records for VMware products."
order: 507
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://github.com/vmware/vcf-security-and-compliance-guidelines"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 3 * * 0"
rawEndpoint: "none"
---
`broadcom-vmware-security-fetch-processor` stores VMware Security Advisories (VMSA) as one record per CVE with the `VMSA-` id as an alias, adds Tanzu stemcell and Cloud Foundry buildpack product rows where release notes name a CVE, and publishes CRIT records for VMware products (vSphere, vCenter, ESXi, NSX, Tanzu and others).

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `broadcom-vmware-security-fetch-processor` |
| Image | `go-processors:broadcom-vmware-security-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 3 * * SUN` UTC, weekly on Sunday at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 90 min expected; stopped after 360 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Broadcom's own advisory portals cannot be read without a browser session, so the processor uses public, structured alternatives:

- **VMSA advisories:** the markdown pages in VMware's [vcf-security-and-compliance-guidelines](https://github.com/vmware/vcf-security-and-compliance-guidelines) repository. This is a curated subset of advisories (vSphere and VCF focused), not the full VMSA archive. It changes a few times a month.
- **Tanzu enrichment:** Ubuntu Security Notices, BOSH Linux stemcell releases, and ten Cloud Foundry buildpacks' release notes.

Outbound hosts: `api.github.com`, `raw.githubusercontent.com`, `ubuntu.com` (HTTPS). Nothing is cloned. The published manifest passes no GitHub credentials to this task, so GitHub reads are anonymous (60 API requests an hour per egress address); a run uses a few dozen, more while the history pass pages through older releases.

## Licence and passthrough

None of these sources is listed in the Vulnesis licensing appendix. The VMware repository, Ubuntu notices and Cloud Foundry release notes are each published under their owners' terms; check the publisher's terms before redistributing. Advisory text is stored as published and tagged with the source `broadcom-vmware`. Vulnesis-derived: the Tanzu product labels built from release notes, and every CRIT field.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids in the advisory page | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `VMSA-YYYY-NNNN` folder name | `aliases` | `/v2/info/{identifier}` |
| Page title | `containers.cna.title` | `/v2/vuln/{identifier}` |
| Changelog date, else "On Month D, YYYY" in the text | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| Introduction section (else first paragraph, 1,500 characters) | `descriptions` | `/v2/vuln/{identifier}/advisories` |
| Advisory page URL | `references` | `/v2/vuln/{identifier}/advisories` |
| Stemcell release (`ubuntu jammy v1.1193`) and its USN `cves_ids` | `vendor` `VMware`, `product` "Tanzu BOSH Stemcell (ubuntu jammy)", `versions` | `/v2/vuln/{identifier}/affected` |
| CVE ids in buildpack release notes | `product` "Cloud Foundry ...-buildpack", `versions` | `/v2/vuln/{identifier}/affected` |

## Processing conditions and source shortcomings

- The CVE is always the primary id; the VMSA id and the other CVEs in the same advisory are aliases.
- Advisories without a CVE are skipped. Advisories whose content is unchanged and whose CVEs are all stored are not stored again, but their CRIT records are re-published every run.
- Advisories with no parseable date are stored with publication date zero (1 January 1970); this affects many 2021 and 2022 advisories.
- No CVSS score or CWE is read from the pages, and no score is derived from the text, because the text is advisory-level rather than per CVE.
- Older releases do not change, so they are read once. Until that history pass is done, each run reads every release both upstreams still serve (up to 1,000 per GitHub repository) and every Ubuntu notice, newest first, and saves how far back it got; a run cut short reports `truncated` and the next continues. Each run also covers the last 60 days, so new releases do not wait for the history. Once the pass is done, runs read only the newest releases and the last two years of Ubuntu notices.
- Tanzu rows never create a vulnerability record of their own. They are attached only to CVEs that already have a VMSA record from this processor, so stemcell and buildpack CVEs that VMware's repository does not cover are dropped.
- CRIT: VMware services are matched from the text; buildpacks are marked "rolling replace", stemcells "rebuild and redeploy", everything else "version update". Unmatched advisories are queued for [CRIT inference](/onprem/processors/crit-inference-processor/).
- Coverage is the main weakness. The repository is a curated subset and buildpack release notes rarely name CVEs, so expect gaps against Broadcom's full VMSA list.

## API endpoints

- `/v2/vuln/{identifier}`, `/v2/info/{identifier}`: per-source record `broadcom-vmware`, with the VMSA id in `aliases`.
- `/v2/vuln/{identifier}/affected`: VMware, stemcell and buildpack rows.
- `/v2/broadcom/archives` and `/v2/broadcom/archive/{month}`: VMSA advisories by month beside Bitnami advisories. The `csafUrl` field there links the CSAF document. With `PUBLIC_BASE_URL` set (onprem-k3s sets it to your API hostname), these links point at `/v2/archive-files/...` on your own API, served from your bucket.
- `/v2/crit/lookup` and `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `vmware`.

**Raw endpoint:** none: advisory records are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 3 * * 0` (Sunday 03:00 UTC), the published schedule. The VMware repository changes a few times a month and each run re-reads two years of Ubuntu notices and the newest releases, so weekly is the right cost. The history pass takes about 35 minutes of each run and finishes in one to three weekly runs.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit. No scratch disk beyond writable `/tmp`. Network volume is a few tens of megabytes per run, mostly paged Ubuntu notices, and more during the history pass. Database growth is a few hundred records plus affected rows.

## Depends on and feeds

No prerequisites for the advisories. [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) supplies the canonical CVE date used in CRIT records and the scores this source lacks. Unmatched advisories feed [crit-inference-processor](/onprem/processors/crit-inference-processor/). [bitnami-git-processor](/onprem/processors/bitnami-git-processor/) supplies the Bitnami half of `/v2/broadcom/archives`.

## Use cases

- Resolve a `VMSA-` id or a vSphere CVE to VMware's advisory text with `vulnesis vdb vuln` or `vulnesis vdb advisories`, the CLI pointed at your vdb-api through `VULNESIS_API_URL`.
- Query CRIT records for VMware products through `/v2/crit/lookup`.
