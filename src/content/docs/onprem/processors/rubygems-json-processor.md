---
title: "RubyGems malware scanner"
nav: "RubyGems"
description: "Polls RubyGems.org activity feeds, records each newly published gem version and publishes malware advisories for gems with malicious install-time code."
order: 410
group: "Package registries"
sources: ["processors.json@7c297161", "https://rubygems.org/api/v1/activity/just_updated.json"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "*/10 * * * *"
rawEndpoint: "none"
---
This processor polls the RubyGems.org activity feeds, records every gem version published since the last run, and scans the `.gem` archive for malware. A gem with factual malicious evidence gets a `GCVE-110-GEM-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `rubygems-json-processor` |
| Image | `go-processors:rubygems-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `40 * * * *` UTC, hourly at :40 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

RubyGems.org, run by Ruby Central, publishes two activity feeds, `just_updated` and `latest`, each listing the most recent 50 gem versions, plus a JSON document per gem. Gems are published all day across a catalogue of roughly two hundred thousand gems. See the [activity feed](https://rubygems.org/api/v1/activity/just_updated.json).

Outbound hosts: `rubygems.org` (feeds, gem documents and `.gem` downloads), `api.github.com` (upstream repository enrichment) and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). Nothing is cloned.

## Licence and passthrough

RubyGems.org data is published under its own terms of service; gem contents are licensed by their authors. Nothing is passed through as an advisory: advisories, CWEs, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| gem `name` | `package`, `containers.cna.affected[].packageName` | `/v2/malware/{ecosystem}/{package}`, `/v2/vuln/{identifier}` |
| `version`, `version_created_at` | `version` | `/v2/packages/search`, `/v2/packages/safety-matrix` |
| gemspec `extensions`, `extconf.rb`, `.rb` / `.c` sources | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506, CWE-94, CWE-200) | `/v2/vuln/{identifier}` |
| indicators in that code | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `source_code_uri`, `homepage_uri`, `project_uri` | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Both feeds are merged and de-duplicated by gem name; only versions created after the last run's newest are processed. Missing fields are filled from the per-gem document.
- The gemspec is read for native extensions (compiled by `extconf.rb` at install time), `post_install_message` and executables; Ruby, C and `ext/` build files are scanned up to about 512 KB.
- An advisory needs one piece of evidence (`eval` of decoded data, `system` or backtick execution, `Net::HTTP` exfiltration), a known-bad owner, or two weaker signals together; reputation alone never publishes. Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-GEM-`).
- Versions your reviewers cleared as false positives are never flagged again. Declared authors and emails are never recorded as threat actors; an attribution pass links actors only on a substantive basis.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- The feeds hold only the latest 50 entries each and there is no change serial. Any version pushed out of both feeds between two runs is never seen; at an hourly interval a busy hour exceeds that easily.
- A run that stops at its time budget keeps its position at the first version it did not reach and reports the run as truncated; the next run continues from there.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-GEM-*` and `GCVE-110-VULN-GEM-*`, `source` `rubygems`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}` with `rubygems`.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts, Safe Harbour data in `/v2/packages/safety-matrix`.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/rubygems-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Recommended `*/10 * * * *`, more often than the published hourly schedule, because the 50-entry feeds are the only window onto new versions. A run with nothing new fetches two small feeds and exits, so frequent runs cost little. Runs never overlap: a run still going blocks the next. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. At most 100 gems are fetched per run, so network volume is a few tens of megabytes and `/tmp` use is small. First and later runs are the same size. Growth is one package-version record per new gem version plus a few advisories.

## Depends on and feeds

- Nothing must run first. The GitHub App credentials are optional: without them the task runs and skips GitHub enrichment.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Block malicious gems: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Check a gem before adopting it with `/v2/malware/rubygems/{package}`.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
