---
title: Evaluation order
description: The order the Package Firewall checks a package version, what each step returns, and which steps an allow entry waives.
order: 2
sources: [package-firewall/internal/policy/checker.go, package-firewall/internal/handler/other_names.go, package-firewall/internal/handler/curation_gate.go, package-firewall/internal/handler/ecosystem_handler.go, package-firewall/internal/fw/fw.go]
checked: [package-firewall@d92b256]
updated: 25 Dec 2026
---

The first matching step decides. Each blocked step returns the status for its reason; see [Block responses](/package-firewall/reference/responses/).

![The Threat signals page: each signal with its switch, the HTTP status the client receives and what it blocked in the last 30 days](/img/package-firewall-policy-spot-v3-dark.webp)

| # | Step | Reason | `details.rule` | Status | Allow entry waives it |
|---|---|---|---|---|---|
| 1 | Deny list entry for the package or version | `denylisted` | none | `403` | no, deny wins over allow |
| 2 | `allowlist_only` and no allow entry | `not_allowlisted` | none | `403` | an allow entry is the fix |
| 3 | Known-bad artifact digest (artifact path or metadata) | `malware` | `known_bad_hash` | `423` | no |
| 4 | Inline malware scan verdict on metadata | `malware` | `malscan` | `423` | no |
| 5 | Exact-version malware record | `malware` | `malware` | `423` | no |
| 6 | KEV | `vuln` | `kev` | `426` | yes |
| 7 | Weaponized exploitation | `vuln` | `weaponized` | `426` | yes |
| 8 | Active exploitation | `vuln` | `active_exploitation` | `426` | yes |
| 9 | Public PoC or exploit | `vuln` | `poc` | `426` | yes |
| 10 | Bad actor | `bad_actor` | `bad_actor` | `428` | yes, but only an entry with version `*` |
| 11 | CVSS, then EPSS, then CESS threshold | `vuln` | `cvss`, `epss`, `cess` | `426` | yes |
| 12 | End of life | `eol` | `eol` | `422` | yes |
| 13 | Version lag (filtered metadata only) | `eol` | `version_lag` | `422` | yes |
| 14 | Cooldown | `cooldown` | `cooldown` | `425` (Go) or removed from metadata | yes on Go only |

With `allowlist_only`, when a Helm chart file name can stand for several charts, the one with an allow entry counts, provided its version has three numbers.

Then the mode applies: in `warn`, any block from steps 3 to 14 is served as an advisory and logged `WARN`.

## Malware details

- **Wildcard records.** A malware record that covers every version (`*`) is prone to false positives on current, legitimate releases. It never blocks: the request is served with `X-Vulnetix-Firewall: advisory` and an `X-Vulnetix-Firewall-Advisory` header, and logged `WARN`. Later steps still apply.
- **Fail closed.** If the split between exact and wildcard records cannot be computed, the version is blocked as malware.
- **Block malware off.** With `blockMalware = false`, the known-bad digest gate on metadata and the inline scan record a `WARN` with `(not blocked: org policy blockMalware=false)` instead of blocking. The digest gate on artifact paths (OCI blobs, Homebrew bottles) blocks regardless.
- **Cleared versions.** When Vulnesis staff have cleared a package version, the malware gates pass it for every organization. A false positive that your organization marked works for your organization only.
- **Whole-catalogue documents.** A malware hit inside a repository-wide index (Homebrew `formula.json`, Helm `index.yaml`, Conda repodata, `APKINDEX`, CRAN `PACKAGES`) is recorded as `WARN` and filtered per entry, so one bad entry does not refuse the whole index.
- **Attributed digests.** When a known-bad digest appears in one package's metadata and the adapter can say which releases carry it, only those releases are blocked.

## Bad actors

When `blockBadActors` is on and the package's maintainer (or a maintainer SSH or GPG key) matches a high or medium confidence threat actor, the whole metadata response returns `428`, not just one version. The headers carry `X-Vulnetix-Firewall-Threat-Actor`, `-Threat-Actor-Url` and `-Linked-Malware`. An allow entry with version `*` suppresses it and the proxy logs `WARN bad-actor block suppressed by org allowlist`. An allow entry for one version does not unblock the whole package.

## Allow-entry scope

Entries carried over from the old bad-actor exceptions table have scope `bad_actor`. They waive step 10 and nothing else. Entries made on the curation lists have scope `full`. See [Allow and deny lists](/package-firewall/curation/lists/).
