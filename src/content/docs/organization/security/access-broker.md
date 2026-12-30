---
title: Access Broker
description: Put your internal apps and APIs behind one address that checks every request, attaches the secret from your vault and records each decision.
order: 3
sources: [vdb-site/docs/access-broker.md, vdb-site/api/internal/handler/access_api.go, vdb-site/api/internal/handler/access_requests.go, smart-access-broker/docs/hosted.md, smart-access-broker/docs/threat-model.md, config-schemas/schemas/AccessApp.schema.json, config-schemas/schemas/AccessRule.schema.json]
checked: [vdb-site@09439db, smart-access-broker@a13f660, config-schemas@79b39cf]
updated: 30 Dec 2026
---

Access Broker stands in front of an app or API. It proves who is calling, checks each request against your authorisations, adds the secret the app needs, and writes down what it decided. Clients change only the host name they call. Nothing is installed on them, and they never hold the app's secret.

:::caution[Not available yet]
Access Broker is being rolled out. Its pages open now, but you cannot set it up yet, and app addresses do not work yet. This note goes away when they do.
:::

Open it at **Access Broker** in the product switcher ([access-broker.vulnes.is](https://access-broker.vulnes.is)). It is included in Enterprise. An owner, admin or developer sets it up; other members see the apps they can open, their own requests and their own log.

## Set it up

1. **Sign-in method.** Add one of type `vulnesis` so that members use their Vulnesis account, or connect your own OpenID Connect provider.
2. **App.** Give the address where the app runs and the sign-in methods it accepts. The hosted broker does not call private addresses, so the app must be reachable from the internet.
3. **Authorisation.** Nobody can open an app until an authorisation allows it. A matching deny always wins over an allow. Start with the least access that works.
4. **Provider**, only when the app needs a secret. It names an entry of the [Secrets vault](/organization/security/secrets-vault/), and says how to attach it: as basic or bearer authorization, a header, a query field or a cookie. The entry must also be granted to the app.

## What each page is for

| Page | What it holds |
|---|---|
| Overview | The apps you can open. For those who manage it, also the next setup step and what waits for an answer |
| Requests | Members who were refused and ask for access |
| Identities | Who used the broker and when, and the keys and accounts linked to a member or service account |
| Authorisations | Who may do what, in which app, from where |
| Apps | The apps, their addresses and the state of each address |
| Logs | Each decision, with the authorisation and the checks behind it |
| Providers | How the broker tells services apart, and the secret for each |
| Sign-in methods | How callers prove who they are |
| Lists | Addresses, networks and domain names to refuse, to allow, or for authorisations to name |
| Platform drift | Settings managed as code that differ from the code |

## Answer a request for access

An owner or admin can allow the refused path, its folder or the whole app, for good or until a date. An owner can also give access for up to 24 hours. That is not configuration, so it never shows as drift.

What an approval for good does depends on who manages the authorisations:

| The authorisations are | Result |
|---|---|
| made in Access Broker | The authorisation is written at once |
| managed as code, with [Drift protection](/platform-iac/guides/drift-protection/) on | No authorisation is written. You get the snippet to add to your code, and the request closes when that code is applied |
| managed as code, with Drift protection off | The same snippet. You can also apply it at once, and it then shows as drift |

## How soon a change works

A change normally reaches the hosted broker within about a minute. A person who loses access can keep an open session for about that long.

## Limits

- HTTP, WebSocket, server-sent events and gRPC over HTTP. No other TCP protocols.
- When two providers fit a request equally well, or none does, the request is refused. A secret is never sent on a guess.
- The log holds the names of query fields, not their values, and never a token or secret.

To run the broker on your own host instead, see [Access Broker on-prem](/onprem/networking/access-broker/).
