---
title: Review and audit
description: The curation review queue, the two staleness settings that fill it, bulk actions, and the append-only audit trail of every list decision.
order: 2
sources: [saas/prisma/models/package-firewall.prisma, vdb-site/api/internal/handler/package_firewall_lists.go, vdb-site/api/internal/handler/package_firewall_suggest.go, vdb-site/api/internal/handler/factory_links.go]
checked: [vdb-site@1a06d67, saas@50cedf37]
updated: 23 Dec 2026
---

Curation decisions age. The Package Firewall app asks you to look at an entry again when it is old or unused, and records every change.

## Review settings

Set on the [Review](https://package-firewall.vulnes.is/review) page; read by the Package Firewall app only, never by the proxy.

| Setting | API field | Default | Flags an entry when |
|---|---|---|---|
| Re-review a decision after | `staleDecisionDays` | `90` | it was decided or last reviewed more than N days ago |
| Flag an entry unused after | `staleUsageDays` | `90` | no matching request has been seen for N days |

Flagged entries are listed on [Review › Due for review](https://package-firewall.vulnes.is/review/due) and, for allow entries, [Review › Unused entries](https://package-firewall.vulnes.is/review/unused). [Review › Everything waiting](https://package-firewall.vulnes.is/review) lists them with the rest. Reviewing an entry stamps `reviewedAt` and `reviewedBy` without changing the decision. [Review › Warned](https://package-firewall.vulnes.is/review/warned) lists wildcard malware advisories (`WARN`) waiting for an allow or deny decision.

## Bulk actions

Select up to 100 entries and apply one action:

| Action | Effect |
|---|---|
| `review` | Re-affirm the decision; resets the review clock |
| `move` | Move between the allow and deny lists |
| `activate`, `deactivate` | Turn the entry on or off without deleting it |
| `delete` | Remove the entry. Its audit history stays. |

The list view filters by list, ecosystem, free-text package search and **unreviewed only**, sorts by any column, and pages up to 100 entries at a time.

## Audit trail

Every create, update, move, review, activate, deactivate and delete writes a `PackageFirewallListAudit` row with the actor, the old and new value, and the reason. The trail is append-only. Deleting an entry keeps its audit rows (the link to the entry is set to null rather than cascaded), so the record that a decision was made survives the decision.

Open an entry's history from its row on the [Rules › Allow list](https://package-firewall.vulnes.is/lists) or [Rules › Deny list](https://package-firewall.vulnes.is/lists/deny) page.

## Getting to an entry from elsewhere

- The package search on the Allow list and Deny list pages merges three sources: the ecosystem's public registry search, your organization's own firewall traffic, and your curation lists. A slow registry only adds a note to the results.
- Software Factory cards and other Resolve Platform pages link to `https://package-firewall.vulnes.is/lists?pkg=<ecosystem>:<name>&version=<v>&add=allow`, which opens the decide form at that package with the add confirmation ready (`add=deny` for the deny list).
