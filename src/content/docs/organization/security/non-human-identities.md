---
title: Non-human identities
description: See which agents and services use your apps, decide what each kind may do, and name the person who answers for it.
order: 5
sources: [smart-access-broker/docs/non-human.md, vdb-site/docs/access-non-human.md, config-schemas/schemas/AccessProvider.schema.json, config-schemas/schemas/AccessIdentity.schema.json, config-schemas/schemas/AccessConnection.schema.json]
checked: [config-schemas@6f97005]
updated: 02 Jan 2027
---

Service accounts, OAuth apps, API tokens and AI agents use the same apps as your people. [Access Broker](/organization/security/access-broker/) recognises those that say or prove what they are, and sorts each into one of three kinds. You decide what each kind may do.

Open them under **Non-human identities** in Access Broker. For keys that agents use without getting them, see [Secret Shield](/organization/security/secret-shield/).

## Three kinds

| Kind | Who | Without a choice of yours | Counts in the month as |
|---|---|---|---|
| **For a person** | Acts for somebody that we can name | The same as the person | That person |
| **On its own** | No person, but an id of its own | Blocked | One identity, once it is let through |
| **Cannot be identified** | Clearly not a person, and nobody knows which one it is | Blocked | One identity for each origin that it states, once it is let through |

An origin is what such a caller says of itself: an issuer, the address of its keys, or a client name without its version. All those that say nothing share one. Anybody can invent a name, so a provider lets in at most 10 origins in a month unless you choose another number.

What acts for a person never gets more than the person has at that moment. When they lose access, so does everything that acts for them.

## How one is recognised

| Sign | Says | Can it give access? |
|---|---|---|
| A token whose actor (`act`) or profile names an agent or service | Which agent, and for whom | Yes, when your sign-in method accepts the issuer |
| Microsoft Entra ID marks an agent, the user account of an agent, or an app | Which one | Yes, in the same way |
| A Web Bot Auth signature | That it has the same key as before | Yes, when you accepted its key directory |
| A Vulnesis service account, or an identity that you registered as an agent or service | Which one | Yes |
| A user agent, `Signature-Agent` or MCP client name of a known agent or bot | What it says of itself | No. It can only make access stricter |

**An agent that hides itself is not found.** The log says "no sign of an agent" for everybody else, which is no proof of a person.

## Decide what each kind may do

Open **Settings**, **Providers**, and choose for each kind:

| Kind | Choices |
|---|---|
| For a person | The same as the person, or only read |
| On its own | Block, only read, or read and change |
| Cannot be identified | Block, only read, or read and change |

Before you save, the page shows how many more identities the last 30 days would have had, and what they cost.

**Both have to say yes:** the provider's choice, and an [authorisation](/organization/security/access-broker/). An authorisation that names nobody in particular covers people and what acts for them. One that should let in something on its own names it, or its kind. A denying authorisation without a kind stops everybody.

**Only read** lets through `GET`, `HEAD` and `OPTIONS`. Some services also read with `POST`, such as a search, GraphQL or an MCP server. Name those paths and tools in the provider. Templates do it for you. What an MCP server says of its own tools is not believed.

## Agents and services

The list has everything that used the broker, and what your [connections](#connections) found. Open one to see its apps, its permissions and keys, who allowed it, and who answers for it.

Somebody **on its own** needs a person who answers for it: a member of your organisation. When a provider names an owner, the page shows it as what the provider says, and nothing depends on it.

### Let one in

Choose **Allow** on its page, or answer its request under **Requests**. One form sets who answers for it, which apps, how much, and until when. It writes the identity, the authorisation and the provider's choice together, and says what that costs. With [Drift protection](/platform-iac/guides/drift-protection/) on, you get the snippet for your code instead.

A blocked caller on its own gets a `403` in JSON with a reference, and asks by that at most once a day for an app.

### Block one for good

Open it and choose **Block for good**. Every app refuses it from then on, and so does every key that agents can use that day, whatever else lets it in. When it acts for people, they keep their own access.

This makes two authorisations that deny, one for apps and one for keys. Their names begin with `blocked-`. To let it in again, remove both under **Authorisations**. The one for keys names the keys that exist that day, so a key you add later needs its own look.

### Hand one over

Whoever answers for an agent can give that to another member: under **My apps**, choose **Hand over** and write their email address. They get a message. What the agent may do stays the same.

### Needs attention

This page groups what is waiting by what to do about it:

- nobody answers for it, or whoever did has left
- somebody left, and what they allowed at a provider still lives there
- it goes around the broker and uses the provider directly
- it was not used for 90 days
- its key never ends
- it may do more than it used
- it waits for a review
- a key of Secret Shield is also handed out to computers
- a connection does not work

## Limits that people set

An owner can switch on **own limits** under **Settings**, **General**. Everybody can then limit the agents that act for them, under **My apps**: the same as you, only read, or nothing. It is off at the start.

A stricter limit counts within about two minutes. To give an agent more again, the person signs in afresh with a passkey or a second factor, because an agent that runs under their account could press the button too. A limit holds for an agent that its sign-in names. One that is known only by its user agent can call itself something else, and then the limit no longer fits it. Where that matters, let agents only read in the provider. When you switch own limits off, the ones that exist stay, and an owner can lift them.

## Connections

A connection reads which agents, services and tokens exist at a provider, also those that never use the broker. Add one under **Settings**, **Connections**.

| Provider | Finds | Needs, to read | Cannot see |
|---|---|---|---|
| Entra ID | Apps, agents, who allowed what | `Application.Read.All`, `Directory.Read.All`. For the last use also `AuditLog.Read.All` and Entra ID P1 | The last use, without P1. It comes from a beta API of Microsoft |
| Google Workspace | Apps that people allowed | `admin.directory.user.readonly`, `admin.directory.user.security` | When an app was allowed or last used |
| Okta | API tokens and service apps | `okta.apiTokens.read`, `okta.apps.read`, `okta.users.read` | Tokens that no longer work |
| GitHub | Fine-grained tokens, installed apps | The Vulnesis app, with its newer permissions accepted | Classic tokens. GitHub lists them to nobody |
| AWS | Roles, users and access keys | The role of your AWS integration, with `SecurityAudit` | |
| Slack | Approved apps | `admin.apps:read`, as an org admin | Anything without Slack Enterprise |

- **Google:** there is no smaller permission that reads these tokens. It also lets us take them back. We do that only if you choose it.
- **Okta:** the service app must sign in with a key pair, with proof of possession (DPoP) turned off.
- The same agent at two places is joined by its issuer and id, never by its name.
- When a check fails, the last good result stays, with its age.

### When one goes around the broker

While a kind is blocked, one of that kind can still use the provider directly. Each connection says what happens then:

| Choice | What it does |
|---|---|
| **Show it** (at the start) | Lists it with the steps to end it yourself |
| **An owner can end it** | An owner disables or revokes it here, after seeing what stops. The connection needs a permission to write |
| **End it automatically** | Each check does it |

Automatic has fixed limits. An owner first looks at what it would end today. It never ends the provider's own apps, the app that we read with, one that you authorised, or one that somebody brought back. More than 10 in one check stops it until an owner answers. You get a message for each one.

What was disabled can be brought back. What was revoked cannot: its token is gone. AWS roles and installed GitHub apps are only shown.

"Only read" cannot be enforced at a provider. One that could write there is shown, and is not ended for it.

## Before it starts to count

For an organisation that has Access Broker already, nothing is blocked for these reasons until the day in your notice, at least 14 days after it. **Before release** lists what will stop, with **Keep it** on each row. Until then the log says what would have been refused.

## When one is refused

The log has one of these for the refusal:

| Code | Why |
|---|---|
| `no_rule` | No authorisation lets it in |
| `blocked_kind` | The provider does not let in this kind |
| `blocked_by_person` | The person that it acts for has stopped it |
| `ended` | Its registration has ended |
| `only_reads` | It tried to change something and may only read |
| `too_many_origins` | More origins came this month than the provider lets in |

## Manage it as code

| Kind | What it holds |
|---|---|
| [`AccessProvider`](/platform-iac/kinds/access-provider/) | `nonHuman`: the choice for each kind. `reads`: where `POST` only reads |
| [`AccessIdentity`](/platform-iac/kinds/access-identity/) | `nonHuman`: an agent or service, who answers for it, its review and its end |
| [`AccessRule`](/platform-iac/kinds/access-rule/) | `who.kinds`: `person`, `agent`, `service`, `unidentified` |
| [`AccessAuthMethod`](/platform-iac/kinds/access-auth-method/) | Type `webBotAuth`, with the key directories that you accept |
| `AccessConnection` | One connection to a provider |

This lets one agent read one app. The app `wiki` exists already, and names the provider `wiki` in its `providers`:

```yaml
apiVersion: vulnetix.com/v1
kind: AccessIdentity
metadata:
  name: triage-agent
spec:
  nonHuman:
    kind: agent
    owners: [jo@example.com]
    purpose: Sorts new issues
  links:
    - type: oidc
      issuer: https://login.example.com
      subject: triage-agent
---
apiVersion: vulnetix.com/v1
kind: AccessProvider
metadata:
  name: wiki
spec:
  nonHuman:
    distinct: readOnly
---
apiVersion: vulnetix.com/v1
kind: AccessRule
metadata:
  name: triage-reads-wiki
spec:
  effect: allow
  apps: [wiki]
  who:
    identities: [triage-agent]
```

## What it cannot do

- It does not find an agent that hides itself, such as one that uses a person's browser.
- A Web Bot Auth key shows that it is the same caller as before, not which company runs it.
- A request to an app does not say which program on a computer made it.
- Blocking at the broker does not end a token at the provider. Use a connection for that.

What it costs is on the [Access Broker](/organization/security/access-broker/#what-it-costs) page. What is refused, or only found by a connection, is free.
