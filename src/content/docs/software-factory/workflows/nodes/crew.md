---
title: Crew node
description: A workflow step handing work to agents on a host, covering the card, host choice, replicas, retries, the author's brief and what happens when no host is free.
order: 13
sources: [vdb-site/docs/factory.md, vdb-site/docs/factory-engine.md, vdb-site/docs/factory-remediation.md, vdb-site/api/internal/handler/factory_engine_node_crew.go, vdb-site/api/internal/handler/factory_engine_handoff.go, vdb-site/api/internal/handler/factory_engine_card_finding.go, belai/docs/kanban.md, vdb-site/api/internal/handler/factory_host_select.go]
checked: [vdb-site@419ff58, belai@1c4f29c]
updated: 23 Dec 2026
---

A crew step is where agents do the work. The engine writes a card on the [board](/software-factory/workforce/board/), picks a host that has the repository and offers the crew or agent, and dispatches workers to it. The workers claim the card, work on it, and move it. The step finishes when the card does.

## Config

| Key | Values | Notes |
|---|---|---|
| `crew` or `agent` | a crew or agent name | A crew from your library, a built-in crew such as `belai:security`, or a worker agent such as `belai:patcher`. |
| `mode` | `goal`, `agent`, `plan`, `auto` | The Belai mode the session starts in. |
| `brief` | text, at most 2,000 characters | Your instructions for this step. See below. |
| `codeTier` | `smart`, `fast`, `vault:<entryId>` | Which model route codes. See [Model routing](/software-factory/cost/model-routing/). |
| `replicas` | 1 to 8 | How many workers to start for an agent step. |
| `maxAttempts` | 1 to 10 | Retries before the line stops. Left out, `autonomy.max_attempts`. |
| `runOn` | `auto`, `pix_sandbox`, `self_hosted`, `host:<uuid>`, `label:<name>` | Where it runs. Left out, `hosts.runOn`. |
| `runOnFallback` | `none`, `auto` | What to do when the `runOn` target has no eligible host. |
| `testsPostEnd` | `off`, `session`, `goal`, `goal_plan` | When Belai runs the tests after the agent finishes. |
| `testsOnFail` | `off`, `diagnose`, `fix` | What Belai does when those tests fail. |
| `showInternalWork` | `decisions`, `security`, `all`, `hidden` | How much of the agent's internal work shows in the transcript. |

A crew step can also carry agent limits: `agentCostUsd`, `agentFinalizeAt`, `agentMaxAttempts`, `agentMaxContinuations`, `agentMaxPasses`, `agentMaxWallMinutes` and `agentMaxIterations`. Each falls back to the workflow's limit, then to the organisation's `agents.*` setting. 0 keeps the agent profile's own. See [Budgets](/software-factory/cost/budgets/).

Naming no crew or agent, or a name that is not a valid one, is refused with `crew_not_found`. Naming both is refused with `invalid_type`. A well-formed name that no host offers is not caught on publish; it shows when the step looks for a host (see below). A malformed `runOn` is refused with `runs_on_invalid`. Naming a background agent instead of a worker gives the warning `agent_not_dispatchable`.

## The brief

`brief` tells the agents what the step is for when its title does not say enough. "Go modules" names an ecosystem, not the task. The engine writes it into the card between the lines `--- Brief from the workflow author ---` and `--- End of brief ---`, followed by the facts of the event that started the run. The two are never merged, so text from an event can never pass as your instructions.

A step with a brief gets its own card. A card holds 4 KiB. If the brief and the event facts do not both fit, the facts are left out.

## How the card is written

The card is written so the right worker will claim it:

| The step names | Assignee | Labels | List |
|---|---|---|---|
| A worker agent | the agent as hosts advertise it, such as `belai:builder` | the agent's claim labels, then `factory` and `wf-<slug>` | the list the agent claims from, usually `backlog` (`review` for `belai:reviewer`) |
| A crew | `crew:<name>` | the first member's claim labels, then `factory` and `wf-<slug>` | that member's list |

The later members of a crew take the card through the crew's own handoffs. A retry puts the card back where the agent claims from.

A security step's card also carries a finding, because Belai's verifier writes the VEX for the card's finding id and sends back a card that has none. A step is security work when its crew or agent is `belai:security`, `belai:patcher` or `belai:verifier`, or when its workers claim cards labelled `vuln`. The card gets the most severe finding with a CVE or GHSA id from the nearest earlier [scan step](/software-factory/workflows/nodes/scan/), and its `finding`, `package`, `ecosystem` and `severity` lines lead the body, before the brief. `version` is added when the scan gave an installed version. Steps with `ownCard` take different findings, since Belai does not work two cards with the same finding or package at once. See [Remediation candidates](/software-factory/workflows/remediation/#the-finding-on-a-card).

## Choosing the host

The engine looks at the online hosts of the run's principal: the workflow's author, or for a default, the member who enabled the organisation. A host is eligible if it advertises the crew or agent and either has the repository checked out or can clone it. Keleustes Sandboxes never clone; they work on the repositories you added. Eligible hosts are tried in this order:

1. hosts that have the repository before hosts that would clone it
2. within each, the hosts `hosts.runOn` prefers
3. then the most free worker slots
4. then the most recently seen

A full host stays in the list, last in its class. Its dispatch is refused with the cap and the next host is tried. See [Hosts and placement](/software-factory/workforce/hosts-and-placement/) for `runOn` and the eligibility page.

## Replicas

`replicas` starts several workers for one agent step in one go, up to what the host has room for. If not all fit, as many as fit start. A crew's replicas are its members' own.

## When the step finishes

Belai has no callback, so the step reads the card:

| The card | The attempt |
|---|---|
| reaches `done`, or `review` without the label `needs-verify` | succeeds |
| is in `review` labelled `needs-verify` | waits for the verifier, which publishes the branch |
| waits in `review` labelled `needs-verify` and no verifier takes it within `autonomy.no_host_ttl_hours` | fails with `verify_stalled` |
| reaches `blocked` | fails |
| is untouched when the dispatch is refused, expires or is stopped, or the session ends | fails |
| is held by a worker whose lease has not run out when the dispatch is refused or expires | waits until that lease ends plus one minute, then reads the card again |
| is never claimed within `autonomy.claim_ttl_minutes` | fails with `card_unclaimed` |

A worker of a crew already running over the repository can take the card before the host answers the dispatch. The step then follows that worker instead of failing, so the card is not put back in the backlog over its result. When the lease runs out with the card unfinished, the attempt fails with `dispatch_refused` or `dispatch_expired` and is retried.

### When the work is handed on

A worker can hand its work to another card instead of finishing it: `belai:repro` finds the cause and files a builder card for the fix, then moves its own card to `done`. The step does not end there. It follows the cards handed off from its card, up to 5 handoffs deep, and waits while any of them is unfinished. A handoff in `review` labelled `needs-verify` is still unfinished. A handoff filed from a card that carries a finding takes the same finding id and its package lines, so the verifier can write the VEX for it. When they are all in `review` or `done`, the step takes the pull request from the newest finished handoff that has one, or else the newest one's branch.

The step does not wait for a handoff held behind the work's own pull request. Belai does not hand out a backlog card while another card for the same finding has an open pull request. When a finished handoff has a pull request and every unfinished one is still in `backlog`, the step ends with that pull request. The cards left in the backlog are worked after it closes, outside the run.

A handoff nobody finishes within `autonomy.no_host_ttl_hours` (6 by default) fails the attempt with `handoff_stalled`, naming the card.

A failed attempt is retried with a backoff, up to `maxAttempts`. Then the line stops and the run fails.

Below autonomy `suggest` (that is, at `observe`), the crew step is skipped.

## When no host can take it

If no host is eligible, the engine works out why and acts on it:

| Situation | The step |
|---|---|
| The node sets `runOnFallback: none` with an explicit target | Fails at once with `no_host`, and the run fails. The card is removed so no other host picks it up. |
| No machine has the repository, or nothing can run the work, and no fallback is set | Is skipped with `no_host_skipped`. The run carries on. |
| `runOnFallback: auto` and another host is eligible | Runs there. The dispatch event says it fell back. |
| Anything else | Waits, with the reason on the step, up to `autonomy.no_host_ttl_hours`. |

The reasons a step waits are `launching`, `repo_not_cloned`, `draining`, `profile_not_offered`, `host_offline`, `failed_relaunching` and `stopped_by_user`. When no host takes the step, the run page shows every host and why it was passed over.

> [!WHY] Why a missing repository is skipped, not waited on
> If no machine has the repository, waiting will not fix it. A default workflow that skips quietly lets the rest of the run go on. Set `runOnFallback: none` on a step that must not be skipped, and it fails loudly instead.

## Unattended sessions

Every dispatch the engine makes asks the worker to stay running until there is work, and carries `ask` from the organisation's `belai.ask_permission`. That is off by default: workflow workers run tools without stopping to ask. Guardrails still apply.

## Related

- [Crews](/software-factory/workforce/crews/) and [Agents](/software-factory/workforce/agents/)
- [Hosts and placement](/software-factory/workforce/hosts-and-placement/)
- [Waiting for a machine](/software-factory/runs/waiting-for-a-machine/)
