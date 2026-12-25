---
title: "Go module index malware scan"
nav: "Go modules"
description: "Records newly published Go module versions, scans their source for malicious code within a size limit, and writes Vulnesis-authored malware advisories."
order: 415
group: "Package registries"
sources: ["processors.json@7c297161", "https://index.golang.org/index"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "25 Dec 2026"
recommendedSchedule: "30 * * * *"
rawEndpoint: "none"
---
This processor follows the public Go module index, records each newly published `module@version` as a Go package version, and scans the module's `.go` and `go.mod` files for malicious behaviour. Large modules may be scanned only in part or not at all. It does not read the Go vulnerability database (vuln.go.dev); Go CVE advisories arrive through the GHSA and OSV processors.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `go-json-processor` |
| Image | `go-processors:go-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 * * * *` UTC, hourly at :30 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 55 min expected; stopped after 220 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Go module mirror (Google) publishes a time-ordered index of every module version it has fetched, as newline-delimited JSON, updated continuously. For each new version the processor reads metadata and `go.mod` from the module proxy and downloads the module zip to scan its `.go` and `go.mod` files; the source of a large module may not be read. The `go.mod` from the proxy is always scanned. No git clone is made.

Outbound hosts: `index.golang.org`, `proxy.golang.org`, `api.github.com` (repository lookups), `vulnes.is` (the known-bad indicator feed; if unreachable, that check is skipped), and any host named in a non-GitHub module path, probed to see whether it is a Gitea or Forgejo forge. A fixed egress allow-list cannot cover the last group; blocked probes are ignored.

`GITHUB_APP_ID` and `APP_PRIVATE_KEY` are optional: without them the processor runs and skips GitHub lookups. Use your own GitHub App. `GITHUB_APP_ACCOUNT` is optional; when it is unset and the App has exactly one installation, that installation is used.

## Licence and passthrough

The index and proxy are Google services under the Go module mirror's terms; module source keeps its own licence. Nothing is passed through: the advisories, CWE, CVSS vectors, indicators and attribution are Vulnesis-derived and covered by your Vulnesis terms. If you redistribute API output, these records are your install's derived work, not a third-party feed.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Index `Path`, `Version` | package name and version | `/v2/{package}/versions`, `/v2/packages/search` (`ecosystem=go`) |
| Proxy `.info` `Time` | version publish time | `/v2/{package}/versions` |
| Module path (`github.com/owner/repo`) | repository | `/v2/packages/enrichment` |
| Evidence in `.go` files or `go.mod` | id `GCVE-110-GO-<year>-<n>`, `descriptions`, `problemTypes` (CWE-506, plus CWE-94 or CWE-200) | `/v2/vuln/{identifier}`, `/v2/malware/go/{package}` |
| Embedded emails, claimed GitHub project | `threatActors` | `/v2/malware/go/{package}` |

## Processing conditions and source shortcomings

- Resumes from a timestamp cursor. The first run starts 48 hours back, not at the start of the index.
- A run stops itself shortly before its expected duration and saves the cursor. On a busy index most runs end this way, so the install can lag the index head.
- An advisory is written only on factual evidence (shell execution, decode-then-exec, `//go:generate` downloads, credential exfiltration, a known-bad indicator), a known-bad owner, or two independent corroborating signals. Weak signals are kept as context on the package version.
- Dual-use code (an `exec` with no sign of malice) becomes a vulnerability candidate with a conservative CVSS vector, not a malware record, and names no threat actor.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held. The gate asks the decision model, never a language model.
- A version a reviewer has cleared is never re-flagged.
- Go has no registry publisher accounts, so attribution is limited to the claimed GitHub project and embedded emails.
- Static matching also fires on security tooling and installers; such detections rest on text patterns, so they are held for review unless the decision model confirms them.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-GO-*` ids, with `x_dataSource` `go` in the Vulnesis ADP container.
- `/v2/malware/go/{package}`: advisories and `threatActors`. The indicators this processor records (endpoints, domains, IPs, hashes) are not in its `iocs` list, which only `osm` records fill; no vdb-api route returns them.
- `/v2/gcve` and `/v2/gcve/{year}/{month}` list the issued identifiers.
- `/v2/cli.sca` with malware included.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/go-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Recommended `30 * * * *`, the published schedule: the index never stops moving and each run is time-boxed, so hourly keeps the lag bounded. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. Running more often costs little: each run does a bounded amount of work from the cursor.

## Hardware

The published CPU and memory fit; the known-bad indicator set (about 270,000 entries) and one module zip at a time are the main memory users. `/tmp` must be writable for the indicator feed cache. Network is the main cost, up to 8 MB per module version. Database growth is one package version per module version scanned, plus few advisories.

## Depends on and feeds

- No processor must run first.
- [GitHub enrichment](/onprem/processors/github-enrichment-processor/) fills in the repositories this processor seeds, including Gitea and Forgejo ones.
- [Malscan STIX feed](/onprem/processors/malscan-stix-processor/) publishes the indicators it records.

## Use cases

- Block malicious Go dependencies in CI: `vulnesis scan` with `--block-malware`, with `VULNESIS_API_URL` pointing at your vdb-api.
- Check a module before adopting it through `/v2/malware/go/{package}`.
- In Vulnesis's hosted Resolve Platform, the same records appear in Package Firewall package intel.
