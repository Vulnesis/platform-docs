---
title: "Go module index malware scan"
nav: "Go modules"
description: "Scans every newly published Go module version for malicious code and records Go package versions and Vulnesis-authored malware advisories."
order: 415
group: "Package registries"
sources: ["processors.json@20b53560", "https://index.golang.org/index"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 * * * *"
rawEndpoint: "none"
---
This processor follows the public Go module index, records each newly published `module@version` as a Go package version, and scans the module's source for malicious behaviour. It does not read the Go vulnerability database (vuln.go.dev); Go CVE advisories arrive through the GHSA and OSV processors.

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
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Go module mirror (Google) publishes a time-ordered index of every module version it has fetched, as newline-delimited JSON, updated continuously. For each new version the processor reads metadata and `go.mod` from the module proxy and downloads the module zip (capped at 8 MB) to scan its `.go` files. No git clone is made.

Outbound hosts: `index.golang.org`, `proxy.golang.org`, `api.github.com` (repository lookups), `vulnes.is` (the known-bad indicator feed; if unreachable, that check is skipped), and any host named in a non-GitHub module path, probed to see whether it is a Gitea or Forgejo forge. A fixed egress allow-list cannot cover the last group; blocked probes are ignored.

processors.json marks `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY` required, so onprem-k3s keeps the CronJob suspended until both are set, though the processor runs without them and only skips GitHub lookups. Use your own GitHub App and set `GITHUB_APP_ACCOUNT` to the account it is installed on; the default is `Vulnesis` and nothing sets it for you.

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
- With a SystemOne decision endpoint configured, a detection is dropped only on a near-certain "legitimate" answer; with it off, every detection is kept. The gate asks the decision model, never a language model; `GO_MALWARE_GATE_MODEL` in the current manifest is only logged and is removed in the next one.
- A version a reviewer has cleared is never re-flagged.
- Shortcoming: Go has no registry publisher accounts, so attribution is limited to the claimed GitHub project and embedded emails.
- Shortcoming: static matching over-fires on security tooling and installers; expect false positives without the decision endpoint.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-GO-*` ids, with `x_dataSource` `go` in the Vulnesis ADP container.
- `/v2/malware/go/{package}`: advisories and `threatActors`. The indicators this processor records (endpoints, domains, IPs, hashes) are not in its `iocs` list, which only `osm` records fill; no vdb-api route returns them.
- `/v2/gcve` and `/v2/gcve/{year}/{month}` list the issued identifiers.
- `/v2/cli.sca` with malware included.

**Raw endpoint:** none: the scanned source text is archived to the object store per module version but not served by the API.

## Scheduling

Recommended `30 * * * *`, the published schedule: the index never stops moving and each run is time-boxed, so hourly keeps the lag bounded. To change it, edit it where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap. Running more often costs little: each run does a bounded amount of work from the cursor.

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
