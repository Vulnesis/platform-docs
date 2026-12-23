---
title: "ConanCenter (C and C++) malware scanner"
nav: "ConanCenter"
description: "Clones the ConanCenter recipe index, records each changed recipe's newest version and publishes malware advisories for recipes with malicious build code."
order: 413
group: "Package registries"
sources: ["processors.json@7c297161", "https://github.com/conan-io/conan-center-index"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "15 2 * * *"
rawEndpoint: "none"
---
This processor clones the ConanCenter index, records the newest version of each C or C++ recipe that changed, and scans the recipe's build code for malware. A recipe with factual malicious evidence gets a `GCVE-110-CONAN-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `conan-git-processor` |
| Image | `go-processors:conan-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `15 2 * * *` UTC, daily at 02:15 |
| CPU and memory | 1 vCPU, 2 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

JFrog's Conan team maintains [conan-center-index](https://github.com/conan-io/conan-center-index), a git repository of about two thousand recipes (`conanfile.py`, `conandata.yml`, `config.yml`) that ConanCenter builds from. Changes land through reviewed pull requests, many per day.

Outbound hosts: `github.com` (git clone over HTTPS), `api.github.com` (upstream repository enrichment) and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). The index is cloned at run time with depth 1 into a scratch directory under `/tmp`, unless you pass `--repo-dir` to keep it elsewhere.

## Licence and passthrough

conan-center-index is published under the MIT licence; the libraries the recipes build carry their own licences. Nothing is passed through as an advisory: advisories, CWEs, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| recipe directory name | `containers.cna.affected[].packageName`, `package` | `/v2/vuln/{identifier}`, `/v2/malware/{ecosystem}/{package}` |
| newest version in `config.yml` | `version` (ecosystem `conan`) | `/v2/packages/search` |
| `conanfile.py`, `conandata.yml` source URLs and hashes | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506 and specifics) | `/v2/vuln/{identifier}` |
| indicators in those files | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `homepage`, `url` in the recipe | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- With a saved commit, recipes touched between it and the new head are scanned. With none, the last 300 commits are walked; if that yields nothing, every recipe in the tree is enumerated.
- `conanfile.py` runs at `conan install` and build time and goes to the install-script rules; the YAML files go to source-URL and indicator rules.
- An advisory needs one piece of evidence, a known-bad owner, or two weaker signals together; reputation alone never publishes. Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-CONAN-`).
- Versions your reviewers cleared as false positives are never flagged again. Commit authors and emails are never recorded as threat actors; an attribution pass links actors only on a substantive basis.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- A run cut short by its time budget keeps its position at the first recipe it did not reach and reports the run as truncated; the next run continues from there.
- With the published setup each run starts from a fresh depth-1 clone, which has no history to compare against the saved commit. The first run enumerates the tree; later runs find no changed recipes. Keep the clone on a persistent volume with `--repo-dir` so pulls build up history.
- Recipes are reviewed before merge, so malware here is unlikely; the value is coverage of the C and C++ supply chain in package lookups.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-CONAN-*` and `GCVE-110-VULN-CONAN-*`, `source` `conan`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}`: `conan` is not one of the route's documented ecosystems, so the lookup matches the name across every ecosystem.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search` and `/v2/ecosystems` counts.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/conan-git-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Keep the published daily schedule, `15 2 * * *`. The index changes in reviewed batches and a daily pass is enough once incremental mode works (see above). Runs never overlap: a run still going blocks the next. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. The same place is where you add `--repo-dir` and a persistent volume.

## Hardware

The published CPU and memory fit the clone and scan. The depth-1 checkout needs a few hundred megabytes of writable scratch space and the same in network transfer each run. A full tree enumeration is the slow case and is bounded by the run's time budget. Growth is one package-version record per scanned recipe plus rare advisories.

## Depends on and feeds

- Nothing must run first. Without the GitHub App credentials the task runs with GitHub enrichment off.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Include C and C++ dependencies resolved through Conan in `vulnesis scan --block-malware` checks, pointed at your vdb-api with `VULNESIS_API_URL`.
- Look up a recipe's newest version with `/v2/packages/search`.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
