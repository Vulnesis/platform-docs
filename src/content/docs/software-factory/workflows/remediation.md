---
title: Remediation candidates
nav: Remediation
description: Several crews each try a different fix for one security issue. The issue lists their draft pull requests, and merging one closes the others.
order: 25
sources: [vdb-site/docs/factory-remediation.md, vdb-site/api/internal/handler/factory_engine_card_finding.go, vdb-site/api/internal/handler/factory_engine_candidates.go, vdb-site/api/internal/handler/factory_candidates_validate.go, vdb-site/api/internal/handler/factory_templates_remediation.go]
checked: [vdb-site@419ff58]
updated: 23 Dec 2026
---

A security problem can often be fixed more than one way. With the remediation steps, one run files an issue for the problem, several crews each try a different strategy, and each attempt becomes a draft pull request. The issue lists the candidates. You merge the one you prefer and the factory closes the others.

## The steps

All of these are [output steps](/software-factory/workflows/nodes/output/) except the two crew settings.

| Step | What it does | Settings |
|---|---|---|
| `create_issue` | Files one issue for the run, with the findings table. A rerun finds the same issue and updates it. | `title` (200 characters), `body` (4,000), `label`, `adopt` |
| `findings_route` | Decides whether the fix is easy or hard from the number of findings | `hardCritical` (default 1), `hardHigh` (default 4) |
| `draft_pr` | Opens the pull request of one crew's branch as a candidate | `from`, `refs`, `strategy` (120 characters) |
| `issue_candidates` | Comments the list of open candidates on the issue. It comments again only when the list changed. | `issue` |
| `add_label` | Adds labels to the run's issue or pull request | `label`, `issue` |
| `follow_up` | Finds the candidate a new comment is about | none |
| Crew `ownCard` | Gives the crew its own board card and branch, so two crews in one run do not share a branch. Each security crew with its own card also gets a different finding of the scan. | on or off |
| Crew `continue` | The crew takes up the card and branch a `follow_up` step found, with the comment as its task | a `follow_up` step |

`from`, `refs`, `issue` and `continue` name a step that comes earlier in the same workflow. Anything else fails validation with `unknown_node`.

`create_issue`, `issue_candidates` and `add_label` need autonomy `suggest`. Below it the step is skipped.

## Steps that route

`findings_route` and `follow_up` choose where the run goes next. In the builder, the inspector's **Where each outcome goes** section connects each outcome to a step. An outcome with no connection ends that branch.

| Step | Outcome | When |
|---|---|---|
| `findings_route` | `easy` | Fewer critical findings than `hardCritical` and fewer high findings than `hardHigh` |
| `findings_route` | `hard` | At or over either count |
| `follow_up` | `continue` | The comment is on a candidate pull request, or on an issue with exactly one open candidate |
| `follow_up` | `outside` | The comment is on a branch or pull request the factory did not open |
| `follow_up` | `none` | No comment text, a slash command, nothing related, or several open candidates and the comment names none |

## The finding on a card

Belai's patcher and verifier work one finding per card. The verifier writes the VEX for the card's finding id and sends a card without one back, and Belai publishes a branch only when its card is done. So the card of a security step carries a finding of the run's scan.

A step is security work when its crew or agent is `belai:security`, `belai:patcher` or `belai:verifier`, or when the workers it is routed to claim cards labelled `vuln`. Its card gets the most severe finding of the nearest earlier scan that has a CVE or GHSA id, with a known-exploited one first within a severity. The finding's facts lead the card body, before the brief:

```
finding: CVE-2026-0002
package: requests
ecosystem: pypi
severity: critical
```

`version` is written only when the scan gave an installed version.

Belai does not work two cards with the same finding, or the same package, at once. The two strategy steps of `remediation-candidates` therefore take different findings: the first the most severe, the second the next one in another package. When the scan has no finding left for a step, its card carries none and the verifier sends it back. The brief still asks each crew to fix the findings of the run. The finding on the card is the one the VEX is written for.

## When a security step is finished

The patcher moves its card to review labelled `needs-verify`, and the branch is published only when the verifier closes the card. A crew step stays running while its card, or a card its work was handed to, is in review with that label. It ends when the card is done or blocked. A card in review that no verifier takes within `autonomy.no_host_ttl_hours` fails the step with `verify_stalled`.

## When a draft_pr step is skipped

With `ifNoBranch: skip`, a `draft_pr` step is skipped for one of two reasons:

| Reason | When |
|---|---|
| `no_changes` | The card records no branch. The crew changed nothing. |
| `not_pushed` | The card records a branch the forge does not have. The crew committed on its host and the host did not publish the branch, for example because the verifier sent the card back. The `step.skipped` event names the branch. The commits stay on the host. |

## When a candidate merges

Every pull request the factory opens is recorded with its issue, branch, card and strategy. A candidate is `open`, `merged`, `closed` or `close_failed`.

When you merge one candidate, the factory closes every other open candidate of the same issue with a comment that names the merged pull request. **Branches are never deleted**, so a closed attempt can be reopened. If the forge refuses a close, the candidate is marked `close_failed` and the run's `candidates.settled` event names it. The issue gets a comment naming the merged pull request, the candidates closed, and any that could not be closed and are still open.

## Follow-up comments

A comment on a candidate, or on its issue, can go back to the crew that wrote it. The `remediation-follow-up` template starts on a new comment with the trigger option `onFactoryBranches`, which lets a person's comment on a factory pull request start a run. Comments the factory wrote itself never start one.

> [!CAREFUL] A comment is not an instruction
> Anyone who can see the repository can comment. A crew step with `continue` fails with `comment_untrusted_sender` unless a [human step](/software-factory/workflows/nodes/human/) approved earlier in the run. The comment reaches the crew as quoted data on the card, never as part of its brief.

## VEX is required

A workflow is security work when it starts from a security source or runs one of these CLI jobs: `scan`, `sca`, `sast`, `secrets`, `iac`, `containers`, `image`, `malscan`, `triage`, `fix`, `vex-apply`, `gha-advisories`, `gha-code-scanning`.

- **At publish**, a security workflow that uses the remediation steps must have a `vex` step before each `draft_pr`. Without one it is refused with `vex_required`. Workflows published before these steps existed are not refused.
- **At run time**, a `draft_pr` step fails with `vex_required` when a `vex` step comes before it and none succeeded.

The VEX document is stored in the run's evidence. The step also commits it to the branch as `.vulnesis/vex/factory-<run>.openvex.json` when it has write access to the repository's contents: a GitHub App installation that grants contents write, or a [forge connection](/software-factory/control/forge-connections/). Without that access no call is made, and the pull request body says the document is in the run's evidence.

Belai opens the draft pull request itself when the verifier closes the card, so the step often finds one already open. It commits the document to that branch the same way, but does not edit the body of a pull request it did not open. When that commit is skipped, only the `vex.commit_skipped` event records it, with the reason `no_contents_write`, `error` or `unavailable`.

## Templates

| Template | Starts on | Does |
|---|---|---|
| `remediation-candidates` | The label `sf:remediate` | Scans, records VEX and routes. An easy fix goes to one crew and one draft pull request. A hard one files the issue, runs two `belai:security` crews with their own cards ("smallest safe upgrade" and "replace or remove") and lists both candidates. Each strategy brief tells a crew that cannot edit files to hand the change to the patcher as a card with the package and the exact change, since a decision alone opens no candidate. |
| `remediation-follow-up` | A comment, factory branches included | Finds the candidate, waits for an approval, then the crew continues its card. A comment on other work sends a notification. |
| `issue-fix` | The label `sf:fix` | Files or adopts the issue, runs one crew with its own card, and opens a draft pull request that refers to the issue. |

## Other forges

The steps work through the GitHub App and through forge connections to GitHub Enterprise Server, Gitea, Forgejo and GitLab. Follow-up comments on a forge other than GitHub have not been tested against a live instance.

## Related

- [Output node](/software-factory/workflows/nodes/output/)
- [VEX](/software-factory/evidence/vex/)
- [sf: labels and /sf commands](/software-factory/workflows/labels-and-commands/)
