---
title: Access Broker
description: Put your internal apps and APIs behind one address that checks every request, attaches the secret from your vault and records each decision.
order: 3
sources: [vdb-site/docs/access-broker.md, vdb-site/api/internal/handler/access_api.go, vdb-site/api/internal/handler/access_requests.go, smart-access-broker/docs/hosted.md, smart-access-broker/docs/threat-model.md, config-schemas/schemas/AccessApp.schema.json, config-schemas/schemas/AccessRule.schema.json, config-schemas/schemas/AccessAuthMethod.schema.json, config-schemas/schemas/AccessIdentity.schema.json]
checked: [vdb-site@042ba9d, smart-access-broker@2318eed, config-schemas@d6125e5]
updated: 31 Dec 2026
---

Access Broker stands in front of an app or API. It proves who is calling, checks each request against your authorisations, adds the secret the app needs, and writes down what it decided. Clients change only the host name they call. Nothing is installed on them, and they never hold the app's secret.

Open it at **Access Broker** in the product switcher ([access-broker.vulnes.is](https://access-broker.vulnes.is)). It is included in Enterprise and self-hosted, and an [add-on](#what-it-costs) for Pro and Business. An owner, admin or developer sets it up; other members see the apps they can open, their own requests and their own log.

## Set it up

1. **Sign-in method.** Add one of type `vulnesis` so that members use their Vulnesis account, or connect your own identity provider. [All types](#sign-in-methods) are below.
2. **App.** Choose it from the [templates](#add-an-app), or give the address where your own app runs and the sign-in methods it accepts. The hosted broker does not call private addresses, so the app must be reachable from the internet.
3. **Authorisation.** Nobody can open an app until an authorisation allows it. A matching deny always wins over an allow. Start with the least access that works.
4. **Provider**, only when the app needs a secret. It names an entry of the [Secrets vault](/organization/security/secrets-vault/), and says how to attach it: as basic or bearer authorization, a header, a query field or a cookie. The entry must also be granted to the app.

## Add an app

**Apps**, then **Add an app**, lists templates for 54 services that organisations use, some worldwide and some in one country. A template knows where the service's API is and how it takes its key. You give the key, say who may use it and choose how much they may do. The key goes into the Secrets vault. If you choose that a client keeps its old key, that key then only says who the client is, and the broker swaps it for the new one.

For anything else, choose **your own app** and give its address. You can give it a picture: a PNG, JPEG or WebP file of up to 1 MB.

## Sign-in methods

An app accepts one or more of these. Except for a Vulnesis account, a sign-in works only after you link it to a member or service account under **Identities**.

| Type | A person in a browser | A program, on each request | What you link |
|---|---|---|---|
| Vulnesis account | Signs in as on any Vulnesis page | | Nothing: each member is linked |
| OpenID Connect | Signs in at your provider | Bearer token from the provider | Issuer and `sub` |
| SAML | Signs in at your provider | | Entity id and NameID |
| Tailscale, through `tsidp` | Signs in through the tailnet | Bearer token from `tsidp` | Issuer and `sub` |
| SSH key | Signs a line of text with `ssh-keygen` and pastes the result | A signature over the request | The line of the `.pub` file |
| Bluesky | Signs in at Bluesky, or at another AT Protocol server you name | | The account's DID, not its handle |
| Nostr key | Signs with a browser extension (NIP-07) | A NIP-98 event | The `npub` |
| DID | Pastes a token signed with the DID's key | A signed token | The `did:key`, `did:web` or `did:plc` |
| SQRL | Scans or opens a code with a SQRL client | | The identity key |
| Source network | | The caller's address | Nothing: the network is one caller |
| Web Bot Auth | | A signature with a key from a directory that you accept | The address of the key directory |
| Key in a header, signed request (HMAC) | | The key or signature | The name in the method |
| No sign-in | Not asked | Not asked | Nothing: only authorisations for anonymous callers apply |

When a person signs in with an SSH, Nostr or SQRL key, or a Bluesky account or DID, that nobody is linked to, the page shows the value to link. They can send it to you, or [ask for access](#answer-a-request-for-access) from the same page.

### OpenID Connect and Tailscale

Your provider needs a redirect address. Each sign-in method has its own, which ends with the method's name:

```
https://access.vulnes.is/.access/callback/<your organisation id>/<name of the method>
```

Open the method under **Sign-in methods** to copy the whole address. Register it at the provider exactly as shown. When you rename a method, its address changes too.

### SAML

Give your provider these two addresses:

| Setting at the provider | Value |
|---|---|
| Entity id, or audience | `https://access.vulnes.is/.access/saml` |
| Reply address, or ACS | `https://access.vulnes.is/.access/callback` |

The provider must sign the assertion with SHA-256 or better, and must not encrypt it. Start at the app: a sign-in that begins at the provider is refused. The NameID must stay the same for a person, so a transient one is refused; you can name an attribute to use instead.

### Sign a request with an SSH key

Send three headers:

| Header | Value |
|---|---|
| `X-Access-Time` | Now, in seconds since 1970. It counts for 5 minutes |
| `X-Access-Nonce` | 16 to 128 letters, digits, `-` or `_`, never used before |
| `Authorization` | `SSH `, then the signature without its BEGIN and END lines, on one line |

The signature is over six lines with no newline after the last: the method, the host, the path with its query, the time, the nonce, and the SHA-256 of the body in hex. For a GET request:

```sh
host=wiki-acme.vulnesis.com; path=/pages/1
time=$(date +%s); nonce=$(openssl rand -hex 16)
body=$(printf '' | sha256sum | cut -d' ' -f1)
signature=$(printf 'GET\n%s\n%s\n%s\n%s\n%s' "$host" "$path" "$time" "$nonce" "$body" \
  | ssh-keygen -Y sign -n access@vulnes.is -f ~/.ssh/id_ed25519 | grep -v -- ----- | tr -d '\n')
curl "https://$host$path" -H "X-Access-Time: $time" -H "X-Access-Nonce: $nonce" -H "Authorization: SSH $signature"
```

### Sign a request with a DID or Nostr key

- **DID:** `Authorization: DID `, then a JWT with your DID as `iss`, the app's address such as `https://wiki-acme.vulnesis.com` as `aud`, an `exp` at most 5 minutes away, and a `jti` of 16 characters or more. The key must be one that the DID document lists for authentication. Each token works once.
- **Nostr:** `Authorization: Nostr `, then the event of kind 27235 in base64, as NIP-98 describes. With a body, the `payload` tag is required. Each event counts for 1 minute and works once.

## What each page is for

| Page | What it holds |
|---|---|
| Get started, later Overview | The setup steps that are left. When all are done, the page is called Overview and shows what waits for an answer |
| My apps | A tile for each app you can open, and the apps you may ask for |
| Requests | People who were refused and ask for access |
| Identities | Who used the broker and when, what each one does, and the keys and accounts linked to a member or service account |
| Authorisations | Who may do what, in which app, from where |
| Apps | The apps, their addresses and the state of each address |
| Logs | Each decision, with the authorisation and the checks behind it |
| Providers | How the broker tells services apart, and the secret for each |
| Sign-in methods | How callers prove who they are |
| Deny lists | Addresses, networks and domain names to refuse |
| Allow lists | The only addresses and networks that may sign in |
| Agents and services | [What works for a person or on its own](/organization/security/non-human-identities/), and who answers for it |
| Secret Shield | [Keys that agents use without getting them](/organization/security/secret-shield/) |
| Needs attention | Agents and keys that wait for a decision |
| Connections | Identity providers and services where agents are looked for |
| Platform IaC | Download your settings as Terraform, YAML or CLI commands, upload a file after a preview, and read the schemas |
| Platform drift | Settings managed as code that differ from the code |
| Settings | How the broker works for your organisation |

## See it work with Connection check

Every organisation has one app from the start: **Connection check**. Open it from **My apps**. It runs each check that your own apps get, and shows what each one found: the lists, the sign-in, the authorisation and the log record. It sends nothing on, and changes nothing. You can hide its tile in your browser, and an owner can choose in Settings who sees it.

Every member may open it, without an authorisation. A deny list still refuses them.

## Know the caller in your app

The broker tells your app who is calling in the header `X-Vulnesis-Access-Identity`, a signed JWT. Choose what it holds in **Settings**, under **What apps are told**. Check it before you trust it, because an app that can be reached without the broker could get a header that somebody made up:

| Check | Value |
|---|---|
| Algorithm | `EdDSA` (Ed25519) |
| `iss` | `https://access.vulnes.is/.access/org/<your organisation id>` |
| Keys | The issuer, followed by `/.well-known/jwks.json` |
| `aud` | The address of your app that you gave the broker, without a path, such as `https://wiki.example.com` |
| `exp` | Not passed |

Each organisation has its own issuer and key. Compare `iss` with your own, and do not take it from the token. The organisation id is in the redirect address of an OpenID Connect method.

While an owner [looks at the app as somebody else](#look-before-you-answer), the token also has `"preview": true`, and `act` names the owner.

## Lists

A caller on a deny list is refused before the sign-in. Once an allow list is on, only callers on at least one allow list can sign in, and they still need an authorisation.

| List | Use | At the start |
|---|---|---|
| Vulnesis bad addresses, malware domains, malware sites | Deny | On |
| Tor exit nodes | Deny | On |
| VPN services, hosting networks, CINS Army, blocklist.de, FireHOL level 3 | Deny | Off |
| GitHub Actions, GitHub webhooks | Allow | Off |
| The addresses your team works from | Allow | Off |

- We look for a new copy of each list every hour. When a source fails, the last good copy stays in use.
- An off list shows how many of your requests it would have refused in the last seven days, so you can see the effect before you turn it on.
- An allow list compares addresses only, never names, because anybody can claim to come from a site.
- If an allow list would shut you out, because your own address is on none of them, you are asked first.
- Add your own list by hand or from a [feed](/platform-iac/kinds/access-list/), for every app or for the apps you name.

To find out why somebody is refused, enter their address in **Check an address or domain** on either page.

## Settings

An owner changes these; everybody can read them.

| Part | What you can change |
|---|---|
| Addresses | Your name in every app address. A change moves all addresses at once |
| Signing in | How long a sign-in lasts (8 hours at the start), and **Sign everybody out** |
| Asking for access | Whether people may ask, who may answer, and whether an owner may give access for a time |
| Refusal page | The name and the help text that a refused person sees |
| My apps | Who sees Connection check, and whether people see the apps they can ask for |
| What apps are told | Whether an app gets the person's name and email, groups and role, in a signed header |
| Own limits | Whether people may limit the agents that act for them. Off at the start |
| Alerts | When to tell you about requests, repeated refusals and an app that stops answering |

## Manage it as code

Six kinds hold every setting: [`AccessApp`](/platform-iac/kinds/access-app/), [`AccessProvider`](/platform-iac/kinds/access-provider/), [`AccessAuthMethod`](/platform-iac/kinds/access-auth-method/), [`AccessIdentity`](/platform-iac/kinds/access-identity/), [`AccessRule`](/platform-iac/kinds/access-rule/) and [`AccessList`](/platform-iac/kinds/access-list/). They need the [`vulnesis/resolve` provider](/platform-iac/terraform/) 0.2.0 or later, or the [CLI](/platform-iac/cli/apply/) 0.17.0 or later. Binding a list to chosen apps (`apps` on `AccessList`) needs provider 0.3.0 or CLI 0.18.0. To start from what you have, open **Platform IaC** in Access Broker and choose **Download**.

## Add many people from a file

An owner or admin can upload a list under **Identities**, **Upload a list**. It is a CSV, YAML or JSON file with one row for each email address, at most 500 rows and 512 KB. You see every problem, with its line and how to fix it, and every change before anything is stored.

| Column | Value |
|---|---|
| `email` | Needed |
| `role` | `member`, `developer` or `owner`. Empty means `member` for somebody new, and no change for the others. `admin` is refused |
| `groups` | Names to use in authorisations, with `;` between them in a CSV file |
| `protocol` | Empty for a Vulnesis account, or `oidc`, `saml`, `ssh`, `nostr`, `sqrl`, `wireguard`, `bluesky`, `did` or `custom` |
| `issuer`, `subject`, `accountEmail`, `publicKey` | What the protocol needs: `issuer` and `subject` or `accountEmail` for `oidc`, `issuer` and `subject` for `saml`, `publicKey` for `ssh`, `nostr`, `sqrl` and `wireguard`, `subject` for the rest |

```csv
email,role,groups,protocol,issuer,subject,accountEmail,publicKey
jo@example.com,developer,engineering;on-call,oidc,https://login.example.com,00u1abcd,,
```

People who are new get the normal invitation. A file only adds: it never removes somebody who is not in it. Nobody can change their own role with a file, and an admin cannot lower an owner. All owners hear of each owner that an upload makes.

## See what somebody does

Open a person or service account under **Identities** to see the apps they use, when, from which countries and networks, and how they sign in, over 90 days. What is new in the last seven days stands at the top, such as a first visit from another country, or many more refusals than before. Members see their own.

## Answer a request for access

A person who is refused can ask for access on that page, with a message. This also works for somebody whose key or account nobody is linked to. You can link that account to a member, invite the person, or reject the request.

Under **Requests**, open a request to see the message, who asks and how they proved it, and every check that ran.

### Look before you answer

Under **See the app with this access**, an owner can pick how much to allow and choose **See it as them**. The app opens as that person would see it if you said yes. You can only read, and it ends after 15 minutes, or when somebody answers the request. The person gets a message that you looked, and the log names both of you. An app with its own sign-in shows its sign-in page.

An app that changes something when a page is only opened, such as a sign-out link, does so here too, as that person.

### What an approval does

An owner or admin can allow the refused path, its folder or the whole app, for good or until a date. An owner can also give access for up to 24 hours. That is not configuration, so it never shows as drift.

What an approval for good does depends on who manages the authorisations:

| The authorisations are | Result |
|---|---|
| made in Access Broker | The authorisation is written at once |
| managed as code, with [Drift protection](/platform-iac/guides/drift-protection/) on | No authorisation is written. You get the snippet to add to your code, and the request closes when that code is applied |
| managed as code, with Drift protection off | The same snippet. You can also apply it at once, and it then shows as drift |

## Look at a time, or take the log with you

Under **Logs**, choose the last hour, day, 7 days or 30 days, or two times of your own. **Download** gives what the filters show as a file: CSV for a spreadsheet, or JSON lines, which hold each record as it was written, with its number and hash. One file has at most 100,000 records, and the page says when there are more.

## Check that nobody changed the log

Each log record holds a hash of the one before it, so a record that was changed or taken out breaks the chain. Under **Logs**, an owner, admin or developer can choose **Check the log**. It reads every record that is stored, and says how many are as they were written, or names the first one that is not.

The check cannot see whether the newest records were taken away. It ends with a record number and a hash: keep them. If a later check ends at a lower number, or the record with that number has another hash, the log was changed.

## What it costs

On Pro and Business, Access Broker costs US$7 for each active identity in a calendar month (UTC), billed after the month ends.

An identity is active when a person or machine signed in and was let through to an app at least once in the month. How often does not matter. An agent that acts for a person is that person. An agent or service on its own is one identity. Callers that are clearly no person and cannot be identified count once for each origin that they state, if you let them in. These do not count: refused requests, other callers without a sign-in, Connection check, and an owner who looks at an app as somebody else.

In the month you buy it, only use after the purchase counts. **Settings** shows the number for this month so far.

## How soon a change works

A change normally reaches the hosted broker within about a minute. A person who loses access can keep an open session for about that long.

## Limits

- HTTP, WebSocket, server-sent events and gRPC over HTTP. No other TCP protocols.
- When two providers fit a request equally well, or none does, the request is refused. A secret is never sent on a guess.
- The log holds the names of query fields, not their values, and never a token or secret.
- The broker adds the secret to the request, so the app sees it. An app that repeats request headers in its answers, such as a debug page, shows the secret to the caller. [Secret Shield](/organization/security/secret-shield/) takes its keys out of answers.

To run the broker on your own host instead, see [Access Broker on-prem](/onprem/networking/access-broker/).
