---
title: Ask Strix in Slack
nav: Strix in Slack
description: Ask Strix about your Software Factory from a Slack channel or the app's agent panel. What it reads, who can ask, where the answer shows, and the limits.
order: 6
sources: [vdb-site/docs/messaging.md, vdb-site/api/internal/handler/ask_chat_strix.go, vdb-site/api/internal/handler/ask_chat.go, vdb-site/api/internal/handler/integrations_slack.go]
checked: [vdb-site@1f9f91d]
updated: 23 Dec 2026
---

In a Slack workspace connected to Vulnesis, you can ask Strix how your Software Factory is doing without leaving Slack.

- **In a channel.** Mention the Vulnesis app with your question.
- **In the agent panel.** Open the app's agent panel and type the question. When you open it, Strix greets you and suggests three questions: What is waiting for a person? Which runs are active? What failed this week? While it works, the panel shows that Strix is reading the factory.

## What Strix reads

Strix answers from a snapshot of your factory, taken when you ask.

| Part | Holds |
|---|---|
| The factory | Its state |
| Active runs | Up to 15: workflow, repository, status, reason, tokens and the step in progress |
| Finished runs | The last 10: workflow, repository, status, reason and when it finished |
| Run counts | Runs finished in the last 7 days, by status |
| Waiting on people | How many items wait on a person, by kind, and the first 15 |
| Your live sessions | Up to 10 of your own live Belai sessions: title, host, state and start time |

**It only reads.** Strix has no tools, so it cannot start, stop, change, approve or answer anything. Asked to, it says so and points you to the Resolve Platform. When the snapshot does not hold the answer, it names the page that does: Runs, Checkpoints, Board, Sessions or Budgets. A part it could not read is called unreadable, not empty.

An answer is short plain text, at most 3000 characters, with links removed. A question can be up to 2000 characters. In the agent panel, Strix also reads the last 8 messages of the panel's thread, so you can ask a follow-up. Questions and answers are not stored or logged.

## Who can ask

Only a Slack user linked to a member of your organisation under **People** (**Resolve settings › Messaging**) gets an answer. Anyone else is told to ask an owner or admin to link their account, and nothing is read.

Your organisation needs access to the Software Factory, and Strix Fast switched on in its [budgets](/software-factory/cost/budgets/).

## Where the answer shows

| Asked in | The answer |
|---|---|
| A channel | Ephemeral: only you see it. In the thread when you asked in a thread, else in the channel. |
| The agent panel | In the panel's thread |

## Never an answer or an approval

A mention or an agent panel message never answers an agent's question or approves anything, even when it holds the question's code or is in the thread of the question's notice. When it starts with a code, Strix tells you to reply with the code and no mention, or to decide in the Resolve Platform.

To answer in Slack, type the code without mentioning the app. See [Answering from an issue or a chat](/software-factory/workforce/questions-and-permissions/#answering-from-an-issue-or-a-chat).

## Limits

| Limit | Value |
|---|---|
| Per member | 20 questions in the last hour |
| Per organisation | 300 questions in the last 24 hours |
| Allowance | Each question counts toward your organisation's monthly [Strix allowance](/software-factory/cost/model-routing/) |

At a limit, or with the allowance used, Strix says which one and answers nothing more until it clears.

## Reconnect for the agent panel

The agent panel needs the Slack scope `assistant:write`. A workspace connected before 23 Dec 2026 does not have it: reconnect Slack with **Add to Slack** on [Integrations](/organization/integrations/integrations/#chat-tickets-and-webhooks) to get the panel.

## Related

- [The messaging centre](/software-factory/workforce/messaging-centre/)
- [Calling Strix](/software-factory/strix/calling-strix/) to ask by voice
