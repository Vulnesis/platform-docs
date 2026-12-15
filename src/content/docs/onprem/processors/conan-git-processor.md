---
title: "ConanCenter (C and C++) malware scanner"
nav: "ConanCenter"
description: "Clones the ConanCenter recipe index, records each changed recipe's newest version and publishes malware advisories for recipes with malicious build code."
order: 413
group: "Package registries"
sources: ["processors.json@20b53560", "https://github.com/conan-io/conan-center-index"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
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
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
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
- With a SystemOne endpoint configured, a decision model may drop a detection only when near-certain it is safe; without one (the on-prem default) every detection is kept.
- The saved commit moves to the new head at the end of every run, even one cut short by its time budget, so recipes not reached are not revisited until they change again.
- Opinion: with the published setup each run starts from a fresh depth-1 clone, which has no history to compare against the saved commit. The first run enumerates the tree; later runs find no changed recipes. Keep the clone on a persistent volume with `--repo-dir` so pulls build up history.
- Opinion: recipes are reviewed before merge, so malware here is unlikely; the value is coverage of the C and C++ supply chain in package lookups.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-CONAN-*` and `GCVE-110-VULN-CONAN-*`, `source` `conan`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}`: `conan` is not one of the route's documented ecosystems, so the lookup matches the name across every ecosystem.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search` and `/v2/ecosystems` counts.

**Raw endpoint:** none: the scanned recipe files are archived to the object store but not served by the API.

## Scheduling

Keep the published daily schedule, `15 2 * * *`. The index changes in reviewed batches and a daily pass is enough once incremental mode works (see above). Runs never overlap: a run still going blocks the next. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. The same place is where you add `--repo-dir` and a persistent volume.

## Hardware

The published CPU and memory fit the clone and scan. The depth-1 checkout needs a few hundred megabytes of writable scratch space and the same in network transfer each run. A full tree enumeration is the slow case and is bounded by the run's time budget. Growth is one package-version record per scanned recipe plus rare advisories.

## Depends on and feeds

- Nothing must run first. The code runs without the GitHub App credentials (enrichment off), but onprem-k3s keeps the task suspended until they exist.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Include C and C++ dependencies resolved through Conan in `vulnesis scan --block-malware` checks, pointed at your vdb-api with `VULNESIS_API_URL`.
- Look up a recipe's newest version with `/v2/packages/search`.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
