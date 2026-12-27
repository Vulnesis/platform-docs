---
title: Check the model's answers
nav: Check answers
description: Let a blocked_pattern or pii_redact rule read what the model sends back, what a client receives when an answer is blocked, and the limits in a stream.
order: 9
sources:
  - vdb-ai-firewall/internal/policy/answer.go
  - vdb-ai-firewall/internal/answer/stream.go
  - vdb-ai-firewall/internal/api/answer.go
  - vdb-api/internal/handler/ai_firewall_rules.go
  - cli/pkg/aifirewall/policy.go
checked: [vdb-ai-firewall@be488c9, vdb-api@b8686c7, cli@v0.13.0]
updated: 28 Dec 2026
---

A content rule reads the request unless you say otherwise. Its `direction` changes that:

| `direction` | The rule reads |
|---|---|
| `request` | What the client sends. The default, and what every rule made before this setting does. |
| `answer` | What the model sends back |
| `both` | The request, then the answer |

Only `blocked_pattern` and `pii_redact` rules can read answers. The other rule types judge things only a request has, and are refused with `judges requests only`.

```bash
vulnesis ai-firewall policy guardrail no-keys-in-answers \
  --rule-type blocked_pattern \
  --action redact \
  --direction answer \
  --pattern='\bAKIA[0-9A-Z]{16}\b' \
  --priority 20
```

In a policy file:

```yaml
apiVersion: vulnetix.com/v1
kind: AiFirewallPolicy
spec:
  guardrails:
    - name: no-keys-in-answers
      ruleType: blocked_pattern
      action: redact
      direction: answer
      pattern: '\bAKIA[0-9A-Z]{16}\b'
      priority: 20
```

In the AI Firewall app it is **What it reads** in the rule's editor on [Content rules](https://ai-firewall.vulnes.is/content-rules).

> [!CAREFUL] Older CLI versions ignore the field
> `direction` needs CLI v0.13.0 or later. An older version drops the unknown key without a warning, and the rule then reads requests only.

## What is read

| Read | Not read |
|---|---|
| The text of the answer | The model's reasoning or thinking |
| The arguments of the tool calls the model makes | Images and other non-text parts |
| Streamed and whole answers, on Chat Completions, Responses, Messages and Kiro | Errors the provider answers with |

Tool arguments are matched as the JSON text the model wrote. A quote or a line break inside an argument is `\"` or `\n` there, so a pattern that expects the bare character does not match it.

## What each action does

| Action | Whole answer | Streamed answer |
|---|---|---|
| `redact` | Each match becomes `[REDACTED]` | The same, before the text is sent on |
| `flag` | Passed on, and the match is recorded | The same |
| `block` | `403 answer_blocked`. Nothing of the answer is passed on. | The stream ends with an error event. Text sent before the match has already reached the client. |

Rules for answers run in ascending `priority`, like rules for requests. A redaction changes what later rules read, and the first `block` ends the answer.

The provider has produced the answer by then, so a blocked answer still uses tokens on your provider account.

## Blocking a stream

The status `200` is sent before the answer is known, so a block cannot change it. The stream ends with the error of its own API:

| API | How the stream ends |
|---|---|
| Chat Completions | `data: {"error": {"message", "type": "policy_violation", "code": "answer_blocked"}}` |
| Responses | An `error` event with code `answer_blocked`, then `response.failed` |
| Messages | An `error` event of type `permission_error` with code `answer_blocked` |
| Kiro | An `AccessDeniedException` frame |

Codex stops and shows the message, without asking again. Claude Code asks once more without streaming, gets `403 answer_blocked`, and shows that. The second request uses tokens too.

The response headers of a stream also go out first, so `X-Vulnetix-Firewall-Decision` describes the request only. The inference log has the final decision.

## Limits in a stream

A rule for answers holds back a little of the stream, so that a match split over several chunks is still found. A match longer than 256 characters can be missed in a stream. Whole answers have no such limit.

An answer that cannot be read, for example because the provider sent something that is not valid for its API, is not passed on: `502 answer_unreadable`, or an error event with that code in a stream.

With no rule for answers, answers are passed on as they arrive, unchanged and with no added delay.

## In the log

With [inference logging](/ai-firewall/operations/logs/) on, a match in an answer is a violation with `"direction": "answer"`. The matched text is never recorded. For a stream that was blocked, `decision` is `block` and `statusCode` is `200`.

## Related

- [Content guardrails](/ai-firewall/policy/guardrails/)
- [Error reference](/ai-firewall/reference/errors/)
- [Limitations](/ai-firewall/policy/limitations/)
