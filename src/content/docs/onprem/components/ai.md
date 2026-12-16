---
title: "Bring your own AI"
nav: "AI"
description: "Connect your own LLM gateway, SystemOne decision models and embeddings to the processors: protocols, keys, models, what each use adds and what leaves."
order: 5
sources: ["processors.json@20b53560", "onprem-k3s/docs/ai-gateway.md", "onprem-k3s/secrets.tsv", "onprem-k3s/config/example.env"]
checked: ["vdb-manager@b384562d", "onprem-k3s@a0d507d"]
updated: "16 Dec 2026"
---
AI is optional and off by default. Without it, every processor still imports its source; AI adds inferred fields on top (weaknesses, ATT&CK techniques, affected versions, detection content, cloud resource mappings) and guards one heuristic. Vulnesis-hosted AI is never used on a self-hosted install: you point the processors at a gateway you run. The VDB API makes no AI calls.

This page describes the contract **from the next published manifest**. Images at the manifest the processor pages are pinned to behave differently in a few places, listed under [Current release](#current-release).

The processors expect an OpenAI-compatible gateway, such as agentgateway, LiteLLM, vLLM or a provider's own API. The gateway holds the provider keys and routes by model id. One gateway can serve all three endpoints behind one credential.

| Endpoint | Variable | Request | Used for |
|---|---|---|---|
| LLM gateway | `AI_GATEWAY_URL` | `POST <base>/chat/completions` | generating inferred fields and detection content |
| SystemOne | `SYSTEMONE_URL` | `POST /v1/systemone` | yes/no decisions that gate a heuristic |
| Embeddings | `EMBED_URL` | `POST <base>/embeddings` | exploit similarity for the proof-of-concept pipeline |

Set the ones you want; leave the rest empty. Every URL must be HTTPS, except that plain HTTP is accepted for a host that cannot be public: loopback, a private or link-local address, a single-label name, or a name ending in `.svc`, `.cluster.local`, `.internal` or `.local`. URLs with embedded credentials are refused.

In onprem-k3s set them in the config (or as `onprem.processors.ai.*` on NixOS): `AI_GATEWAY_URL` and `AI_GATEWAY_AUTH_HEADER`, `EMBED_URL` and `EMBED_MODEL`, `SYSTEMONE_URL` and `SYSTEMONE_MODEL`, `TYPESAFE_URL` and `JEV_TYPESAFE_MODEL`. The keys go in the secrets file. A task receives only the settings `processors.json` lists for it, so a registry processor that only asks the decision model never sees `EMBED_URL`. onprem-k3s does not install a gateway.

## LLM gateway

- `AI_GATEWAY_URL` alone turns LLM enrichment on.
- `AI_GATEWAY_TOKEN` is optional. When set it is sent as `Authorization: Bearer <token>`; `AI_GATEWAY_AUTH_HEADER` names another header. With no token, no credential is sent.
- Provider keys are never sent to your gateway. Configure them on the gateway itself.
- **Models** are chosen per activity by settings in the database, re-read every 5 minutes, not by environment variables. Ids are sent in provider-qualified form, such as `moonshotai/kimi-k2.6`, which is the name your gateway must route. An id written in Workers AI form has its leading `@cf/`, `@hf/` or `workers-ai/` removed before the request, so `@cf/moonshotai/kimi-k2.6` reaches your gateway as `moonshotai/kimi-k2.6`.

| Activity | Starting model |
|---|---|
| CWE, ATT&CK, affected versions, Snort rules | `nvidia/nemotron-3-120b-a12b` |
| GitHub proof-of-concept extraction, tree-sitter detection queries | `moonshotai/kimi-k2.6` |
| Exploit defence triage | `qwen/qwen3.8-27b` |
| Defence authoring | `moonshotai/kimi-k2.7-code` |
| Defence repair | `zai-org/glm-5.3` |
| Cloud resource (CRIT) inference | `deepseek/deepseek-v4-flash-0731` |

  Your gateway must serve each id an enabled activity names, or you point the activity at a model you do serve. In onprem-k3s, `just models` lists every activity, `just models set ACTIVITY MODEL` changes one, and `just models on` or `off ACTIVITY` switches it; a change needs no restart. onprem-k3s seeds the ids in provider-qualified form, and renames any Workers AI ids that arrive with a seeded database. With no enabled CRIT model, crit-inference-processor reports no work and leaves its queue pending.

- `AIENRICH_RATE_PER_MIN` paces requests and `AIENRICH_REASONING_EFFORT` limits reasoning tokens. A 429 is retried up to 8 times.
- A Cloudflare AI Gateway URL (`gateway.ai.cloudflare.com`) is the one special case: the token goes in `cf-aig-authorization`, Workers AI ids keep a `workers-ai/` prefix, and `AI_MODELS_API_KEY_<PROVIDER>` is forwarded as the provider key.

## SystemOne decision models

SystemOne is a protocol for models that score yes/no statements and never generate text. A request carries a text state and a list of propositions; the answer is a probability for each. The malware false-positive gate asks four such questions; it never asks a language model.

- `SYSTEMONE_URL` is your decision endpoint; the request goes to `/v1/systemone`. Redirects are refused.
- `SYSTEMONE_API_KEY` is sent as `Authorization: Bearer`; `SYSTEMONE_AUTH_HEADER` overrides the header name. When `SYSTEMONE_URL` is on the same host and port as `AI_GATEWAY_URL` and no key is set, the gateway token is used, and no credential is needed if the gateway checks none.
- `SYSTEMONE_MODEL` names the model in the request; `SYSTEMONE_MAX_QUESTIONS` caps propositions per request (64).
- **TypeSafe Jev** is the fallback, tried after your endpoint: `TYPESAFE_URL` (default `https://api.typesafe.ai`), model `JEV_TYPESAFE_MODEL`, key `TYPESAFE_API_KEY`. If `TYPESAFE_URL` points at your gateway's host, the gateway holds the TypeSafe key and the gateway token is sent. One gateway can serve both the primary and the fallback on the same route, told apart by model name. The thresholds are calibrated for Jev `jev-1.13.0`: answers from another fallback model are recorded but not acted on. Your primary endpoint's answers are acted on whatever its model.
- `JEV_MODE=enforce` (default) acts on decisions; any other value records them only.

## Embeddings

`EMBED_URL` takes the OpenAI embeddings format: `model` and an `input` array in, `data[].embedding` out. Give the base URL (`/embeddings` is appended) or the full `/embeddings` URL, so it can equal `AI_GATEWAY_URL`. `EMBED_API_KEY` is its own credential, sent as Bearer; on the gateway's host with no key set, the gateway token is used. `EMBED_MODEL` defaults to `baai/bge-large-en-v1.5`. The vectors must have **1024 dimensions**: any other width stops the run with a permanent error.

Only enrich-exploit-embed uses embeddings, and the API does not serve them. Their one consumer, the proof-of-concept sandbox, is SaaS-only, so on a self-hosted install embeddings cost calls and storage for no visible result: leave `EMBED_URL` empty unless that changes.

## Credentials

All four AI credentials are optional: `AI_GATEWAY_TOKEN`, `SYSTEMONE_API_KEY`, `TYPESAFE_API_KEY` and `EMBED_API_KEY`. A credential is only ever sent to the host it belongs to; the gateway token goes only to the gateway's own host and port. `EMBED_API_KEY`, `SYSTEMONE_API_KEY` and `TYPESAFE_API_KEY` are needed only for an endpoint on another host than the gateway.

In onprem-k3s all four go in the secrets file. If yours still has a `CF_AIG_TOKEN` line from an earlier release, rename it `AI_GATEWAY_TOKEN`; the token is supplied to the processors under both names, so the currently published images still find it.

## What each use adds

| Use | Processors | Adds | Shown in | When off |
|---|---|---|---|---|
| Weakness and technique inference | NVD, VulnCheck NVD, OSV, GHSA, PyPI, OSS-Fuzz, OSS malware, several distributions and vendors, finding enrichment queue, GitHub PoC | CWE, ATT&CK techniques, detections and mitigations | `/cwe-guidance`, `/attack-techniques`, `/remediation-plan` | fields from the source only; the queue asks again once AI is on |
| Affected versions, tree-sitter queries, PoC extraction, Snort rules | the same | affected ranges where the source has none, code detection queries, exploits, rules | `/affected-packages`, `/v1/vuln/{identifier}/tree-sitter`, `/exploits`, `/snort-rules` | absent |
| Defence chain | aienrich-defence-processor | validated virtual patches and countermeasures from real exploits | `/virtual-patches`, `/countermeasures`, `/defences/counts` | none produced |
| Cloud resource inference | crit-inference-processor | CRIT records for advisories rules could not map, labelled `<source>:ai` | `/crit/lookup` | queue waits; also waits while no CRIT model is set |
| Malware false-positive gate | the package registry processors, PR diff exploits | removes a heuristic malicious-package detection only when the decision model is near-certain it is safe | fewer false `/malware` reports | every detection is kept |
| Exploit embeddings | enrich-exploit-embed | similar-exploit examples for PoC extraction | not served | none written |

## Switches

Two switches in the database, "Cloudflare AI" and "TypeSafe AI", are read before every AI request and start **on**. They govern only services at those vendors: a Cloudflare host follows the Cloudflare switch and a `typesafe.ai` host the TypeSafe switch. A gateway of your own is governed by neither, so with your own gateway the only off switch is leaving its URL empty. If a switch that applies cannot be read, AI counts as off. The hosted admin screen for them is not part of the self-hosted platform.

## What leaves your network

| Endpoint | Receives |
|---|---|
| LLM gateway | public advisory text, titles, references and package names; patch diffs and source excerpts from GitHub and registries; archived exploit code; the CWE and ATT&CK catalogues |
| SystemOne | package name, ecosystem and version, the heuristic's evidence, a capped excerpt of the package's source; advisory text for enrichment checks |
| Embeddings | exploit titles and metadata and capped exploit code |

Your organizations' scan data is not sent: the finding enrichment queue picks which advisories to enrich from your findings, but sends only the public advisory. Every prompt and answer is logged in your own database. Nothing is sent to Vulnesis.

## Model catalogue keys

ai-models-processor keeps the AI Firewall model catalogue current by calling each provider's OpenAI-compatible `/v1/models` with `AI_MODELS_API_KEY_<PROVIDER>`. OpenRouter needs no key; OpenAI, Groq, Mistral, DeepSeek, xAI, Together and Fireworks are skipped without one. It runs no inference and ignores the switches.

## Current release

The processor pages are generated from a pinned [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json). Until that manifest carries the contract above, the images behave as follows:

| Area | Current release |
|---|---|
| Gateway token | `CF_AIG_TOKEN` is required for any gateway and is sent as `cf-aig-authorization: Bearer`. Without it LLM enrichment stays off. |
| Provider key | `AI_MODELS_API_KEY_<PROVIDER>`, chosen by the part of the model id before the first `/`, is sent as `Authorization: Bearer` to any gateway. |
| Model ids | An id starting with `@` or without a `/` is sent with a `workers-ai/` prefix. |
| Switches | LLM gateway requests follow the Cloudflare switch whatever the host. |
| URLs | HTTPS only, with plain HTTP on loopback alone. |
| Embeddings | `EMBED_URL` takes the Workers AI run format (a `text` array in, `result.data` out). `EMBED_API_KEY` is required and is filled from the `SYSTEMONE_API_KEY` credential. |
| SystemOne and Jev | Each needs its own key; neither inherits the gateway token. |
| CRIT inference | With no enabled model, crit-inference-processor reports an error for each candidate. onprem-k3s seeds one, so this arises only if you switch it off. |
| `GO_MALWARE_GATE_MODEL` | Listed in the manifest for the registry processors, and used for nothing but a log line. It is removed in the next manifest. |
