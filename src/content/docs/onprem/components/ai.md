---
title: "Bring your own AI"
nav: "AI"
description: "Connect your own LLM gateway, SystemOne decision models and embeddings to the processors: protocols, keys, models, what each use adds and what leaves."
order: 5
sources: ["processors.json@20b53560", "onprem-k3s/secrets.tsv", "onprem-k3s/config/example.env", "onprem-k3s/deploy/processors/common.yaml"]
checked: ["vdb-manager@22732d1a", "onprem-k3s@b85ba2a7"]
updated: "16 Dec 2026"
---
AI is optional and off by default. Without it, every processor still imports its source; AI adds inferred fields on top (weaknesses, ATT&CK techniques, affected versions, detection content, cloud resource mappings) and guards one heuristic. Vulnesis-hosted AI is never used on a self-hosted install: you point the processors at endpoints you run or pay for. The VDB API makes no AI calls.

There are three independent endpoints. Set the ones you want; leave the rest empty.

| Endpoint | Variable | Protocol | Used for |
|---|---|---|---|
| LLM gateway | `AI_GATEWAY_URL` | OpenAI-compatible chat completions | generating inferred fields and detection content |
| SystemOne | `SYSTEMONE_URL` | SystemOne decision protocol | yes/no decisions that gate a heuristic |
| Embeddings | `EMBED_URL` | Workers AI embedding format | exploit similarity for the proof-of-concept pipeline |

In onprem-k3s set them as `onprem.processors.ai.*` (NixOS) or `AI_GATEWAY_URL`, `SYSTEMONE_URL` and `EMBED_URL` in the config, and the keys in the secrets file. Every processor receives all three.

## LLM gateway

- The processors send `POST <AI_GATEWAY_URL>/chat/completions`. Any OpenAI-compatible server or gateway works, such as a Cloudflare AI Gateway compat endpoint (`https://gateway.ai.cloudflare.com/v1/<account>/default/compat`), LiteLLM, vLLM or a provider's own API.
- `CF_AIG_TOKEN` is **required** for any gateway, Cloudflare or not, and is sent as `cf-aig-authorization: Bearer <token>`. Without it, AI enrichment stays off. A gateway that does not check it ignores the header.
- A provider key is sent as `Authorization: Bearer` from `AI_MODELS_API_KEY_<PROVIDER>`, where the provider is the part of the model id before the first `/`, upper-cased with dashes as underscores: model `openai/gpt-…` uses `AI_MODELS_API_KEY_OPENAI`. Keys exist for Anthropic, OpenAI, Groq, Mistral, DeepSeek, xAI, Together, Fireworks, Alibaba, Moonshot, MiniMax and OpenRouter.
- **Models** are chosen per activity by settings in the database, re-read every 5 minutes, not by environment variables. Use ids of the form `provider/model`; an id starting with `@` or without a `/` is treated as a Cloudflare Workers AI model. The install starts with these:

| Activity | Starting model |
|---|---|
| CWE, ATT&CK, affected versions, Snort rules | `@cf/nvidia/nemotron-3-120b-a12b` |
| GitHub proof-of-concept extraction, tree-sitter detection queries | `@cf/moonshotai/kimi-k2.6` |
| Exploit defence triage | `@cf/qwen/qwen3.8-27b` |
| Defence authoring | `@cf/moonshotai/kimi-k2.7-code` |
| Defence repair | `@cf/zai-org/glm-5.3` |
| Cloud resource (CRIT) inference | none: add one before enabling crit-inference-processor, or it errors |

  onprem-k3s has no command to change them yet; ask Vulnesis support for the statement for your release.

- `AIENRICH_RATE_PER_MIN` paces requests and `AIENRICH_REASONING_EFFORT` limits reasoning tokens. A 429 is retried up to 8 times.

## SystemOne decision models

SystemOne is a protocol for models that score yes/no statements and never generate text. A request carries a text state and a list of propositions; the answer is a probability for each.

- `SYSTEMONE_URL` (HTTPS only, except loopback) and `SYSTEMONE_API_KEY` (sent as `Authorization: Bearer`, or `cf-aig-authorization` on a Cloudflare AI Gateway; `SYSTEMONE_AUTH_HEADER` overrides the header name). The request goes to `/v1/systemone`. Redirects are refused.
- `SYSTEMONE_MODEL` names the model in the request; `SYSTEMONE_MAX_QUESTIONS` caps propositions per request (64).
- **TypeSafe Jev** (`TYPESAFE_URL`, default `https://api.typesafe.ai`, model `JEV_TYPESAFE_MODEL`) is tried after your endpoint, with `TYPESAFE_API_KEY`. The thresholds are calibrated for Jev `jev-1.13.0`: answers from another fallback model are recorded but not acted on. Your primary endpoint's answers are acted on whatever its model. onprem-k3s's `secrets.tsv` does not list `TYPESAFE_API_KEY` yet, so add the row to your fork to use it.
- `JEV_MODE=enforce` (default) acts on decisions; any other value records them only.
- `GO_MALWARE_GATE_MODEL` in `processors.json` is not used for decisions.

## Embeddings

`EMBED_URL` takes the Workers AI run format: a `text` array in, `result.shape` and `result.data` out. `EMBED_API_KEY` is required (Bearer). In the current processors.json, enrich-exploit-embed receives `EMBED_API_KEY` from the `SYSTEMONE_API_KEY` credential, not from an `EMBED_API_KEY` credential of its own, so set the SystemOne key to the embedding key or override the mapping in your deployment. The vectors must have **1024 dimensions**, the size of the default `@cf/baai/bge-large-en-v1.5`; `EMBED_MODEL` records which model you use. Only enrich-exploit-embed uses it, and the API does not serve embeddings. Their one consumer, the proof-of-concept sandbox, is SaaS-only, so on a self-hosted install embeddings cost calls and storage for no visible result: leave `EMBED_URL` empty unless that changes.

## What each use adds

| Use | Processors | Adds | Shown in | When off |
|---|---|---|---|---|
| Weakness and technique inference | NVD, VulnCheck NVD, OSV, GHSA, PyPI, OSS-Fuzz, OSS malware, several distributions and vendors, finding enrichment queue, GitHub PoC | CWE, ATT&CK techniques, detections and mitigations | `/cwe-guidance`, `/attack-techniques`, `/remediation-plan` | fields from the source only; the queue asks again once AI is on |
| Affected versions, tree-sitter queries, PoC extraction, Snort rules | the same | affected ranges where the source has none, code detection queries, exploits, rules | `/affected-packages`, `/v1/vuln/{identifier}/tree-sitter`, `/exploits`, `/snort-rules` | absent |
| Defence chain | aienrich-defence-processor | validated virtual patches and countermeasures from real exploits | `/virtual-patches`, `/countermeasures`, `/defences/counts` | none produced |
| Cloud resource inference | crit-inference-processor | CRIT records for advisories rules could not map, labelled `<source>:ai` | `/crit/lookup` | queue waits |
| Malware false-positive gate | the package registry processors, PR diff exploits | removes a heuristic malicious-package detection only when the model is near-certain it is safe | fewer false `/malware` reports | every detection is kept |
| Exploit embeddings | enrich-exploit-embed | similar-exploit examples for PoC extraction | not served | none written |

## Switches

Two switches in the database, "Cloudflare AI" and "TypeSafe AI", are read before every AI request and start **on**. If they cannot be read, AI counts as off. Which one applies depends on the URL's host: a Cloudflare host uses the Cloudflare switch, a `typesafe.ai` host the TypeSafe switch, any other host neither. LLM gateway requests currently check the Cloudflare switch whatever the host, so turning it off also stops a gateway of your own. The hosted admin screen for them is not part of the self-hosted platform.

## What leaves your network

| Endpoint | Receives |
|---|---|
| LLM gateway | public advisory text, titles, references and package names; patch diffs and source excerpts from GitHub and registries; archived exploit code; the CWE and ATT&CK catalogues |
| SystemOne | package name, ecosystem and version, the heuristic's evidence, a capped excerpt of the package's source; advisory text for enrichment checks |
| Embeddings | exploit titles and metadata and capped exploit code |

Your organizations' scan data is not sent: the finding enrichment queue picks which advisories to enrich from your findings, but sends only the public advisory. Every prompt and answer is logged in your own database. Nothing is sent to Vulnesis.

## Model catalogue keys

ai-models-processor keeps the AI Firewall model catalogue current by calling each provider's OpenAI-compatible `/v1/models` with `AI_MODELS_API_KEY_<PROVIDER>`. OpenRouter needs no key; OpenAI, Groq, Mistral, DeepSeek, xAI, Together and Fireworks are skipped without one. It runs no inference and ignores the switches.
