---
title: "AI provider model catalogue"
nav: "AI models"
description: "Keeps the AI Firewall model catalogue in step with each enabled AI provider's model listing: new models added, delisted ones deactivated."
order: 911
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@de8b4e39", "https://openrouter.ai/api/v1/models"]
checked: ["vdb-manager@de8b4e39", "vdb-api@eb3f16f"]
updated: "16 Dec 2026"
recommendedSchedule: "15 */6 * * *"
rawEndpoint: "none"
---
This processor asks each enabled AI provider which models it serves and updates the model catalogue that AI Firewall policy is written against. It brings no vulnerability data into the VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ai-models-processor` |
| Image | `go-processors:ai-models-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `15 * * * *` UTC, hourly at :15 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | `AI_GATEWAY_TOKEN` |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `de8b4e39a968`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Each built-in AI provider's OpenAI-compatible model listing (`<provider base URL>/v1/models`, JSON). The self-hosted schema seeds these providers as enabled: OpenRouter, Groq, Mistral, DeepSeek, xAI, Together, Fireworks, Alibaba, Moonshot, MiniMax, OpenAI, Anthropic and Kiro. Kiro is never fetched (it has no API key to list with), and providers owned by a tenant are never fetched. Listings change when a provider launches or retires a model; each lists tens to a few hundred.

Outbound hosts are the providers' API hosts, for example `openrouter.ai`, `api.openai.com`, `api.anthropic.com`, `api.groq.com`, `api.mistral.ai`, `api.deepseek.com`, `api.x.ai`, `api.together.xyz`, `api.fireworks.ai`, `api.moonshot.ai`, `api.minimax.io`, and the Alibaba Model Studio host stored for that provider. No git clone.

## Licence and passthrough

Model listings are governed by each provider's API terms. Listing requests use your own optional keys (`AI_MODELS_API_KEY_<PROVIDER>`, for example `AI_MODELS_API_KEY_OPENAI`), each subject to that provider's terms. The provider's model object is stored as metadata; the first-seen date and active flag are Vulnesis-derived. The catalogue is used for policy configuration and is not part of vulnerability API output, so it does not affect redistribution of that output.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `data[].id` (or top-level array `id`) | `slug` | `/v2/cli.ai-firewall-get` (model policies), `/v2/cli.ai-firewall-model` |
| `name` (where given) | `name` | `/v2/cli.ai-firewall-get` (model policies) |
| Presence in listing | `isActive`; `modelCount` per provider | `/v2/cli.ai-firewall-get` |
| `created` | not served (kept as the first-seen date) | none |

## Processing conditions and source shortcomings

- A model seen for the first time is added as active. A stored active model missing from the listing is deactivated, and a listed inactive model is reactivated. Every change to name, metadata or active flag is recorded in a change log.
- An empty listing is treated as a fetch failure, never as every model being withdrawn.
- Duplicate ids in one listing: the first wins. `created` is left out of the change comparison, because some providers stamp it with the request time.
- Listings that paginate with `has_more` and `last_id` (Anthropic) are followed page by page.
- Without a key, OpenAI, Groq, Mistral, DeepSeek, xAI, Together and Fireworks answer 401; those providers are skipped with a warning naming the missing key. OpenRouter needs no key. Keys are sent in the header form stored for each provider (Bearer for most, `x-api-key` for Anthropic).
- One provider failing does not stop the others. The run exits non-zero only when every provider failed, so a provider that fails every run shows only in the task logs.
- Opinion: provider listings carry no deprecation notice. A retired model simply disappears and is marked inactive on the next run, so a policy rule naming it stops matching without warning.
- Opinion: listings are the only input. Capabilities, context limits and pricing differ in shape per provider and are kept only as raw metadata, not normalised fields.

## API endpoints

- `/v2/cli.ai-firewall-get`: providers, active model counts and the organisation's model policy.
- `/v2/cli.ai-firewall-model`: allow or deny a model by slug; only models active in the catalogue can be added to a policy. These routes need an authenticated organisation, not the Community key.

**Raw endpoint:** none: listings are not archived.

## Scheduling

The published schedule is hourly. Every six hours is enough on a self-hosted install: model launches are infrequent, and the AI Firewall gateway that enforces this policy is not part of the self-hosted stack, so freshness matters only when someone edits policy. If you do not use AI Firewall policy at all, switch the task off with `PROCESSORS_DISABLED`. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. Each run fetches every listing in full.

## Hardware

The published CPU and memory are far more than needed: about a dozen HTTP requests and small database writes. No scratch disk beyond `/tmp`. Network volume is a few megabytes per run. Database growth is a few thousand catalogue rows in total, plus change-log rows as providers revise listings.

## Depends on and feeds

No processor must run first; it needs only the seeded provider list. No other processor consumes its output. It does not use the AI gateway, SystemOne or the AI switches, and it makes no model inference calls.

## Use cases

- Keep model allow and deny rules valid as providers add and retire models.
- In Vulnesis's hosted Resolve Platform, the same catalogue backs AI Firewall model policy.
