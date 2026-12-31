---
title: "Administrator tools"
nav: "Administrator tools"
description: "The onprem-k3s commands to run after the stack is up, in order: secrets, seeding and scrubbing, organizations, keys, processors and AI models."
order: 1
sources: ["onprem-k3s/docs/administrator-tools.md", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/README.md"]
checked: ["onprem-k3s@ecf41d1"]
updated: "31 Dec 2026"
---
These are the onprem-k3s commands an administrator runs once the stack is up, in the order to run them. [Install](/onprem/install/overview/) puts them in the full path from an empty machine: seeding is [seeding](/onprem/install/seed/), organizations and keys are [step 6](/onprem/install/6-organisation/), and credentials, processors and checks are [step 7](/onprem/install/7-go-live/). Each is a `just` recipe run from your workstation against the host. None of them calls a Vulnesis service.

The path assumes every organization is on the `enterprise` plan, that keys are generated on the command line or by the host, and that secrets live in Kubernetes Secrets and in Postgres on the host. There is no external secret manager or identity provider. On a NixOS host, organizations, keys, processors and AI models can also be managed [in Headlamp](/onprem/observability/cluster/#organizations). If you run the images in your own platform with your own secret store, you do not need these recipes; you provision the same secrets and records your own way.

| Step | Command | Needed |
|---|---|---|
| 1 | `just auth-keys` | optional, once |
| 2 | `just db-ingest start`, `just db-scrub` | only when starting from a copy of a database |
| 3 | `just org-add` | yes |
| 4 | `just member-add` | optional |
| 5 | `just org-key create` | yes |
| 6 | `just org-list`, `just verify api` | yes |
| 7 | `just proc apply`, `just models` | yes |
| 8 | `just org-key rotate`, `just org-key revoke`, [backups](/onprem/administer/backups/) | as needed |

## 1. Generate the API's own secrets

The VDB API has two secrets of its own: `AUTH_LOCAL_KEY`, which seals every organization's key in the database, and `JWT_SECRET`, which signs session tokens. The host generates both the first time `just up` runs, so this step is optional.

Run `just auth-keys` when you want them generated with OpenSSL on your own machine, for example to keep a copy in key escrow. It writes both to the host's secrets file, copies them into the API's Kubernetes Secret and restarts the API. It refuses once any API key has been issued, because a new sealing key makes every issued key fail.

## 2. Seed the database and remove the source's customer data

**Seeding isn't available yet.** Contact us before you plan an installation that needs existing data. Skip this step for an empty database that [the processors fill](/onprem/install/backfill/) themselves.

To start from a copy of an existing vdb database, store its connection string as `DB_INGEST_SOURCE_URL` with `just secret-add`, then run `just db-ingest start` and follow it with `just db-ingest status` until it reports complete. The processors stay suspended while it runs. The ingest's last step runs the scrub by itself, so a finished ingest never leaves another company's organizations, members, findings or uploads on your host. `just db-scrub dry-run` afterwards shows every customer data set at zero rows. Run on its own, `just db-scrub` first pauses the processors: it stops their timer, suspends the scheduled tasks and waits for running ones to end, at most 180 minutes (`SCRUB_WAIT_MINUTES`). When it exits it resumes them. It refuses at once a database that holds organizations or keys issued on your host.

What the scrub does:

| Class | Data | What happens |
|---|---|---|
| Customer | organizations, members, subscriptions, findings, triage, suppressions, scans, SBOM and SARIF uploads, containers, cloud resources, insights, firewall settings, access logs | emptied |
| Mixed | source repositories and their GitHub data, dependencies, stored files and links, AI call logs, advisory records, reviews and approvals by Vulnesis staff, malware indicators and reports, threat actors and their keys, package maintainers, the AI catalogue, triage policies, licences | only the rows and fields the rules below name are removed |
| Kept | advisory texts, affected products, metrics, exploits, KEV, EPSS, malware hosts and attributions, registries, EOL, rules, feed ledgers | never written |

The rules for mixed data:

- **Repositories.** Public repositories stay. Private, internal and unknown-visibility repositories go, with their branches, runs, issues, pull requests, releases and dependencies. On the public ones, the record of which customer connected or scanned them is cleared.
- **Dependencies.** Published packages stay. Packages known only from a customer's scan or upload go. Links to a customer SBOM and review notes are cleared.
- **Stored files and links.** Customer uploads go. The processors' own advisory, exploit and rule files stay.
- **AI call logs.** Calls made for advisory enrichment stay. Chat, calls made for an organization, and unknown activities go.
- **Advisories and reviews.** Every advisory stays. Vulnesis staff notes and names are removed; the decisions stay. Held or disputed malware reviews go.
- **Malware indicators.** Indicators from a customer's scan, or managed by a customer, go. Feed indicators stay.
- **E-mail addresses.** Fields made for e-mail addresses are emptied. Addresses inside texts, raw records and public keys stay, so treat the copy as holding personal data.
- **AI catalogue, triage policies, licences.** Entries a customer defined go. The built-in ones stay.

The scrub empties part of the addresses first, in batches that are each committed. A stopped run continues where it left off, with `just db-ingest finish` or `just db-scrub apply`. The rest is one transaction that proves its own result before it commits: every customer data set is empty, no kept record still points at a removed one, and no mixed rule still matches. A failed check rolls that transaction back, and the ingest stops with the processors still suspended.

The scrub refuses to run on a database that already holds organizations issued on this host, which is why it comes before step 3. `just db-ingest start` refuses to begin a new copy while an organization with an issued key exists, unless you set `FORCE=1`, which replaces it.

An ingest does not copy files from the source's object storage. Kept records that name a file, such as an exploit's archive, keep the name without the file. After the scrub, the AI model settings are reset to the form described in [Bring your own AI](/onprem/components/ai/).

## 3. Create the organization

`just org-add "Example Corp"` prints the organization's UUID. The plan is `enterprise` unless you name another as a second argument.

Or declare organizations in the host file: a switch makes each missing one with an API key, and `just org-secret NAME` prints it. See [Get your API key](/onprem/install/6-organisation/).

## 4. Add members

A member is a principal of the organization with its own UUID and its own key: a person, a team or a CI pipeline. `just member-add ORG_UUID NAME` prints the member's UUID. What a member uploads belongs to the organization, every member reads the same data, and a member has the organization's plan. A member cannot have members.

One key for the whole organization is enough to start. Add members when you want to revoke one client without touching the others.

## 5. Issue API keys

`just org-key create UUID`, for the organization and for each member, prints the secret and the API key once. Neither is stored in plain text, so a lost key is rotated, not recovered.

Clients send `Authorization: ApiKey UUID:API_KEY`, or sign with SigV4 using the UUID as the access key and the secret. For the Vulnesis CLI, run `vulnesis auth login` with `--base-url` set to your API's URL, `--org-id` and `--api-key`.

## 6. Check

`just org-list` shows organizations, their members, plans and when each key was issued. `just verify api` checks the API over HTTPS by name. Then make one real request with a key, for example to `/v2/vuln/CVE-2021-44228/affected`.

## 7. Turn the processors on

The processors are suspended during an ingest and stay suspended until you apply them.

| Command | Does |
|---|---|
| `just proc apply` | fetches `processors.json` and applies the scheduled jobs |
| `just proc status` | shows every task's schedule, state and last success; a schedule you overrode is shown beside the published one |
| `just proc run TASK` | starts one task now |
| `just models` | lists every AI activity, on or off, with its model |
| `just models set ACTIVITY MODEL` | points an activity at another model |
| `just models on ACTIVITY`, `just models off ACTIVITY` | switches an activity |
| `just models usage` | the calls and tokens of each activity in the last day |
| `just corrections held`, `just corrections exploits` | list what waits for a person: held malware scans, and exploits without an advisory. See [Corrections](/onprem/observability/cluster/#corrections) |

The settings that are yours to choose, applied with `just up processors` or `just nixos-switch`:

| Setting | NixOS option | What |
|---|---|---|
| `PROCESSORS_DISABLED` | `onprem.processors.disabled` | task names not to schedule |
| `PROCESSORS_SCHEDULES` | `onprem.processors.schedules` | your own five-field cron, in UTC, for named tasks, written `TASK=CRON` and separated by semicolons. An invalid cron stops the apply; an unknown task name only warns. |
| `PROCESSORS_CPU`, `PROCESSORS_MEMORY` | `onprem.processors.cpu`, `onprem.processors.memory` | what all processor runs together may reserve: 4 CPU and 12 GiB by default; the largest task alone needs 7 GiB |
| `PROCESSORS_WRITE_STATEMENT_TIMEOUT` | `onprem.processors.writeStatementTimeout` | a longer limit for one processor write statement, such as `20min`, for Postgres on slow storage. Empty keeps 180 seconds |
| `PROCESSORS_QUERY_TIMEOUT_SCALE` | `onprem.processors.queryTimeoutScale` | a number from 1 to 20 that multiplies the processors' read query limits, such as `4`, for Postgres on slow storage. Empty changes nothing |
| `AI_GATEWAY_URL` and the other AI settings | `onprem.processors.ai.*` | your own AI gateway; see [Bring your own AI](/onprem/components/ai/) |

## 8. Rotate, revoke and back up

`just org-key rotate UUID` issues a new key; the old one stops within a minute. `just org-key revoke UUID` removes the key, so the organization or member can no longer call the API.

Turn on [Postgres backups](/onprem/administer/backups/), and keep `AUTH_LOCAL_KEY` with them. A database restored without it cannot open any organization's key, and every key then has to be rotated.
