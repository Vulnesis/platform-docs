---
title: Decision log
description: What the Package Firewall records for each request, with actions, reason codes, the rule that decided and the mirror that answered, and how to filter the log.
order: 2
sources: [saas/prisma/models/package-firewall.prisma, package-firewall/internal/db/logger.go, package-firewall/internal/db/decision.go, package-firewall/internal/handler/decision_log.go, package-firewall/internal/handler/ecosystem_handler.go, vdb-site/api/internal/handler/package_firewall_logs.go, vdb-site/api/internal/handler/package_firewall_log_stats.go, vdb-site/api/internal/handler/package_firewall_insights.go, package-firewall/.repo/maintenance_mode.md]
checked: [package-firewall@901bcfb, vdb-site@1a06d67, saas@50cedf37]
updated: 22 Dec 2026
---

Every request the firewall decides on writes a row to the organization's decision log. Open it on the [Requests](https://package-firewall.vulnes.is/requests) page of the Package Firewall app. Links from other pages of the app open it already filtered.

## Fields

| Field | Content |
|---|---|
| `ecosystem` | The ecosystem ID |
| `modulePath` | The package name. For a whole-catalogue request it may be empty or the request path. |
| `version` | The version, or a comma-separated list for a digest block that hit several releases |
| `endpointType` | What was requested, per adapter: `metadata`, `versions`, `download`, `info`, `zip`, `deb`, `rpm`, `package`, ... |
| `action` | `PASS`, `BLOCK`, `WARN`, `ERROR` |
| `reason` | The block or advisory message, for example `package CVE is in CISA KEV or VulnCheck KEV` |
| `reasonCode` | The [reason code](#reason-codes), or empty for a plain `PASS` |
| `details` | The decision's context as JSON: `rule` (see [Rules](/package-firewall/reference/responses/#rules)), `module`, `version`, whichever of `cvss`, `epss` and `cess` are known, and `score` and `threshold` on a score rule; empty for a plain `PASS` |
| `upstreamUrl`, `upstreamPosition` | The mirror that answered and its place in the mirror order, counted from 1 |
| `latencyMs` | How long the request took |
| `statusCode` | The HTTP status the client was sent |
| `repoFullName` | The repository named in the [credential](/package-firewall/get-started/authentication/#naming-the-repository), or empty |
| `credentialLabel` | `repo` when a repository was named, otherwise empty |
| `createdAt` | Epoch milliseconds |

## Actions

| Action | Written when |
|---|---|
| `PASS` | The request was served with nothing removed. For filtered metadata, one row per requested package. |
| `BLOCK` | The request was refused, or one row per version removed from filtered metadata (including cooldown and version-lag removals). Plan refusals are `BLOCK` too. |
| `WARN` | Served with an advisory: a wildcard malware record, any block downgraded by `warn` mode, a malware hit with `blockMalware` off, a hit in a repository-wide index, weaker malware-scan findings, or a bad-actor block suppressed by an allow entry. |
| `ERROR` | No upstream mirror answered (`502`). |

## Reason codes

The block codes are the `X-Vulnetix-Firewall-Reason` values: `malware`, `vuln`, `cooldown`, `bad_actor`, `eol`, `denylisted`, `not_allowlisted` and `plan`. See [Block responses](/package-firewall/reference/responses/#block-statuses). Three codes appear only in the log:

| Code | Status | Written when |
|---|---|---|
| `addon_required` | `402` | Refused for a missing paid add-on or licence. The client sees reason `plan`. |
| `upstream_error` | `502` | Every mirror failed. Action `ERROR`. |
| `allow_list` | the upstream's | Served because an allow entry waived a rule, or decided the package in `allowlist_only`. `details.waived` and `details.waivedRule` name the waived reason and rule. |

A `WARN` keeps the code and rule of the block it replaced. `statusCode` is the status the client actually got.

Rows are written asynchronously in batches. During a maintenance window no rows are written, and responses carry `X-Vulnetix-Maintenance-Impact: package-firewall-log-capture-paused`.

## Filtering

The Requests page filters by **ecosystem**, **action**, **package** and **version**, 50 rows per page by default and up to 100. To review what `warn` mode would have blocked, filter on `WARN` and look for reasons ending `(warn mode: reported, not blocked)`.

## Package Firewall app views built on the log

The [Home](https://package-firewall.vulnes.is/) page of the Package Firewall app reads the same log in aggregate:

- block counts per rule for the last 30 days;
- weekly decisions for the last 26 weeks;
- the packages blocked most often, with per-package traffic sparklines.

Wildcard malware advisories (`WARN`) waiting for an allow or deny decision are in the **Suggestions** lane of the [Review](https://package-firewall.vulnes.is/review) page.

## Seeing a decision without the Package Firewall app

Every block and advisory carries `X-Vulnetix-Firewall-*` response headers with the same reason. See [Block responses](/package-firewall/reference/responses/#response-headers).
