---
title: Secret Shield
description: Agents call GitHub and other services with a key from your vault that they never get. Every way to add a key, each refusal code, and the limits.
order: 6
sources: [smart-access-broker/src/shield, smart-access-broker/docs/non-human.md, vdb-site/docs/access-non-human.md, config-schemas/schemas/VaultEntry.schema.json, config-schemas/schemas/AccessRule.schema.json]
checked: [config-schemas@6f97005]
updated: 02 Jan 2027
---

An agent that holds a token can be talked into giving it away. With Secret Shield, the agent does not get the key. It names one, describes the request, and [Access Broker](/organization/security/access-broker/) checks it, adds the key, sends it, and gives back the answer without the key.

`GITHUB_TOKEN`, for example, goes to GitHub's REST and GraphQL APIs as a bearer token, and nowhere else.

Open it under **Non-human identities**, **Secret Shield** in Access Broker.

## Set up a key

1. Put the key in the [Secrets vault](/organization/security/secrets-vault/), if it is not there yet.
2. Choose **Add a key**, then the entry. There are ready settings for GitHub, Jira, Stripe and AWS. They close the addresses that show a key or make a new one.
3. Say where the key may go (exact host names), which paths and methods, and how it is added.
4. Write what the key is for. Agents read this to choose, so write it for them.
5. Make an [authorisation](/organization/security/access-broker/) that names the key and who may use it.

Both are needed. The key's settings say what is possible, and the authorisation says for whom.

| Who asks | What they may do |
|---|---|
| An agent for a person | What that person may do with the key, and never more |
| One on its own | Nothing, until the key lets its kind in and an authorisation names it or its kind |
| One that cannot be identified | Never a key. There is no setting for it |

Provider keys, environment variables that are not plain text, and credentials for apps can be used. Connector credentials, management keys and a person's signing key cannot. A key needs at least 8 characters, or it could not be found in an answer.

**Look at who else gets the key.** An entry that is also granted to sandboxes or Belai hosts is handed to them as it is, and an agent there can read it. The page marks these.

## The address

Your organisation has one address for Secret Shield. Copy it from the page. Agents sign in there as at any of your apps.

| Request | Answer |
|---|---|
| `GET /v1/keys` | The keys that this caller may use, and `skill`, the instructions as text. Never a value or a part of one |
| `GET /v1/skill.md` | The instructions as a file |
| `POST /v1/proxy` | Sends a request with a key |
| Any method, `/v1/raw` | The same for large files and for answers that arrive bit by bit |
| `POST /v1/ask` | Asks an owner for a key |
| `/mcp` | An MCP server with the tools `list_keys` and `request_with_key` |

### Give an agent the instructions

`SKILL.md` tells an agent how to use all this. Copy or save it from **Skill for agents**, or from **My apps** for the keys that you may use. It follows the Agent Skills format. It holds the names and descriptions that owners wrote, and no text from a request or from another agent.

## Send a request

```sh
curl https://<your address>/v1/proxy \
  -H "Authorization: Bearer $MY_SIGN_IN" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "GITHUB_TOKEN",
    "as": "bearer",
    "method": "GET",
    "url": "https://api.github.com/repos/acme/web/issues",
    "reason": "Sort the new issues"
  }'
```

| Field | What it is |
|---|---|
| `key` | The name of the key |
| `as` | How it is added. It can be left out when the key has only one way |
| `method`, `url` | The request. `https` only. Without a method it is `GET` |
| `headers` | Headers for the service, without the key |
| `json`, `form`, `multipart`, `text` or `base64` | At most one: the body |
| `reason` | Why. Owners see it in the log |
| `use` | Several keys in one request: a list of `{"key", "as"}`, at most 4, in place of `key` and `as` |

What goes through `/v1/proxy` can be up to 1 MiB. For more, send the real request to `/v1/raw` with the headers `Shield-Key`, `Shield-Url`, and `Shield-As` if the key has several ways. Large bodies there cannot be looked into, so they count as changing something.

## Ways to add a key

You switch on the ways for each key. An agent picks one of them and cannot change it. **Ways to use a key** on the page shows each one with an example.

| `as` | You set | The service gets | Used by |
|---|---|---|---|
| `bearer` | | `Authorization: Bearer` and the key | GitHub, most APIs |
| `basic` | `username`, or nothing when the key is the name | `Authorization: Basic` | Jira, git over https |
| `header` | `name`, `prefix` | A header | `X-Api-Key` |
| `query` | `name` | A field in the address | Older APIs |
| `path` | | The key where the agent writes `:key:` in the address | Telegram, webhook addresses |
| `cookie` | `name` | A cookie | Apps without an API |
| `body` | `at`: a JSON pointer, or a form field | The key in the text | APIs that want it there |
| `hmac` | `name`, `hash`, `over`, `encoding`, `prefix`, `timeName` | A signature in a header | Signed webhooks |
| `aws` | `accessKeyId`, `service`, `region` | AWS Signature Version 4 | AWS, and stores that work like S3 |
| `jwt` | `alg`, `claims`, `keyId`, `minutes` | A short token, signed with the key | GitHub Apps |
| `oauth` | `tokenUrl`, `grant`, `clientId`, `scope`, `audience` | A token that we get with the key | Client credentials, refresh tokens |

With `use`, several of these go into one request, for services that want two keys.

**Be careful with `body`.** An agent could save the key as text at the service, and read it there. Switch it on only where a service needs it, and close every path that stores text.

### Try a key

Under **Ways to use a key**, choose the way and the key, write an address, and choose **Send this as a test**. It sends a real request to the service, as you, with every check that an agent's request gets, and shows the answer. Only `GET` and `HEAD` are possible, and not for a key in the body. Your own authorisations decide, so a test can be refused. The log marks it as a test, and it counts for nobody.

### Open a WebSocket

Open it at `/v1/raw` with the same headers, and `https` in `Shield-Url`. It counts as changing something, so the key and the authorisation have to allow `POST` too, and an agent that may only read cannot open one. It ends after an hour at the latest, and the agent opens a new one. The key is taken out of each message that the service sends. One that the service cuts into two messages is not found.

## Read the answer

The header `Shield-Result` says who answered:

- `service`: the service. Status, headers and body are its own, so a `403` comes from the service. Cookies that it sets are left out.
- `refused`: Secret Shield. The body has `code`, `message`, `ask`, a `reference` for the log, and often what is `allowed`.

`[vault:GITHUB_TOKEN]` in an answer stands where the service repeated the key. We take it out, also in Base64, URL, form, JSON, HTML and hex form, and in an answer that arrives in pieces. Owners get a message when it happens.

A redirect is given back and not followed. The agent can ask for the new address, which is checked like any other.

### Refusal codes

| Code | Why |
|---|---|
| `no_such_key` | There is no key with this name, or this caller may not use it. Both get the same answer |
| `place` | Not one of the key's hosts, or not `https` |
| `path` | Not an allowed path, or a closed one |
| `method` | Not an allowed method |
| `rule` | The authorisation does not cover this request |
| `only_reads` | The caller may only read, and this could change something |
| `blocked_kind` | The key is not for agents of this kind |
| `blocked_by_person` | The person that it acts for has stopped it |
| `not_identified` | The caller cannot be identified |
| `way` | The key is not added this way |
| `which_way` | The key has several ways like this one. Say which |
| `taken` | The request already has something where the key goes |
| `header` | A header that cannot be set |
| `body` | The body has no place for the key, or cannot be read |
| `request` | The request is not complete |
| `too_large` | More than 1 MiB |
| `too_many` | More requests in a minute than the key allows, 60 unless you chose another number. See `Retry-After` |
| `key_unusable` | The key does not fit this way, for example it is no private key |
| `no_token` | The service gave no token for the key |
| `no_answer` | The service did not answer, or packed its answer so that it cannot be checked |
| `not_possible` | Secret Shield cannot do this |

## Only read

An agent that may only read can send `GET`, `HEAD` and `OPTIONS`. For a service where `POST` also reads, name the paths under `reads`. At GraphQL addresses that you name there, we read the query itself: only `query` passes, and a mutation, a stored query or one that cannot be read does not.

## Manage it as code

The settings are the block `shield` of a [`VaultEntry`](/platform-iac/kinds/vault-entry/), with the surface `secret_shield` in its grants. The authorisation is an [`AccessRule`](/platform-iac/kinds/access-rule/) with `secrets`:

```yaml
apiVersion: vulnetix.com/v1
kind: AccessRule
metadata:
  name: triage-reads-issues
spec:
  effect: allow
  secrets: [GITHUB_TOKEN]
  who:
    identities: [triage-agent]
  request:
    methods: [GET]
    paths: [/repos/acme/*/issues]
```

## What it cannot do

- **A service can give the key away in another form.** We find the key in the forms above. One that is reversed or encrypted before it is repeated is not found. That is why the place and the way come first: allow only hosts that you trust with the key.
- **The agent can still do what you allow.** It cannot take the key with it, but it can use it. Allow only what it needs.
- Client certificates, HTTP Digest and the `Range` header do not work.
- What is not `https` does not work, such as databases, SSH and mail.
- A refresh token that the service replaces at each use does not work, because the new one is not saved.

The log has the key's name, the host, path, method and status. It never has a value, a body, or the value of a query field.

A change, a revocation or a new value normally counts within about a minute. Secret Shield has no price of its own: who uses a key counts as at [any app](/organization/security/access-broker/#what-it-costs).
