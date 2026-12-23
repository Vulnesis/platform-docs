---
title: Catalogues and authentication
nav: Catalogues and auth
description: The first-party, Published and open source TEA catalogues, what each caller sees, accepted credential schemes, and why private objects answer 404.
order: 3
sources: [vdb-site/api/internal/handler/tea_routes.go, vdb-site/api/internal/handler/tea_visitor.go, vdb-site/api/internal/handler/tea_v1_routes.go, vdb-site/api/internal/handler/tea_catalogue.go, vdb-site/api/internal/handler/tea_exchange.go, vdb-site/api/internal/handler/tea_repo_visibility.go, vdb-site/docs/tea/exchange-catalogue.md, vdb-site/docs/tea/repo-visibility.md, cli/cmd/tea.go, cli/pkg/tea/client.go]
checked: [vdb-site@257b562, cli@4c8c3b71c]
updated: 23 Dec 2026
---

## Three catalogues

| | First party | Published | Open source |
|---|---|---|---|
| Root (1.0.0) | `https://www.vulnes.is/tea/v1.0.0` | `https://www.vulnes.is/tea/exchange/v1.0.0`, also `/tea/exchange/v1` | `https://www.vulnes.is/tea/public/v1.0.0` |
| Root (0.4.0) | `https://www.vulnes.is/tea/v0.4.0` | `https://www.vulnes.is/tea/exchange/v0.4.0` | `https://www.vulnes.is/tea/public/v0.4.0` |
| Holds | Vulnesis's own products, and your organisation's scans and publications | What every publisher has opened to the caller | The most-starred public GitHub projects, at most 1,500 |
| Anonymous request | The same as Published | Public records of every publisher, at most 300 requests a minute per visitor | Every object, at most 300 requests a minute per visitor |
| Plan to read | None | None, and no account | None, and no account |
| Identifiers | TEI and PURL | TEI and PURL | A TEI and a `pkg:github/owner/repo` PURL only |
| Accepts publication | Yes, at `/tea/v1` and `/tea/v0.4.0` | No | No |
| CLI | `vulnesis tea products` | None | `vulnesis tea --catalogue public products` |

A `pkg:npm/...` or `pkg:pypi/...` purl finds nothing in the open source catalogue: its projects carry GitHub purls only.

## Published catalogue

The Published root lists software its own publisher has put in the log for others to read, whichever organisation published it. It is read only.

| Caller | Listed, searched and readable |
|---|---|
| No credential | `public` records of every publisher, including the records of their [public repositories](#scan-derived-records) |
| Signed in, any plan | `public` and `private` records of every publisher, and records shared with your organisation |

- Every list endpoint and its search parameters cover the same records, so a `private` record turns up in a search and a list as well as by direct link.
- Your own organisation's records appear as other readers see them. Its `internal` records are on the first-party root only.
- A publisher's change can take up to a minute to show.
- Without a credential the limit is 300 requests a minute per visitor; see [Signed-out limit](#signed-out-limit).

## What a credential changes

A credential only ever widens what you see. On the first-party root it gives you your organisation's own catalogue: objects it published or scanned, plus other organisations' objects you may read, by direct link. On the Published root it adds `private` records and those shared with your organisation to the public ones. It is never needed to read public records, or anything in the open source catalogue. On the open source and Published roots a valid credential lifts the signed-out limit.

If you send a credential it must be valid. An unrecognised one is refused with `401`, not downgraded to anonymous, so a stale key fails loudly instead of silently hiding releases.

| Scheme | Header |
|---|---|
| Bearer token | `Authorization: Bearer <token>` (from `POST /token` on 1.0.0) |
| API key | `Authorization: ApiKey <orgId>:<hmac>` |
| Basic | `Authorization: Basic base64(<orgId>:<hmac>)` |

```bash
curl -s -H "Authorization: ApiKey $VULNESIS_ORG_ID:$VULNESIS_API_KEY" \
  'https://www.vulnes.is/tea/public/v1.0.0/products?idType=PURL&idValue=pkg%3Agithub%2Fprefix-dev%2Fpixi'
```

## Signed-out limit

Without a credential, the open source and Published roots each allow 300 requests a minute per visitor. Past that a root answers `429` with `Retry-After`, the seconds until you can send again. A request with a valid credential is not counted.

## What you will not find

| Request | Answer | Why |
|---|---|---|
| An internal object, one shared with someone else, or a private object when signed out | `404 OBJECT_UNKNOWN` | Saying an object exists but is not yours is itself a disclosure. It also stops a caller probing another tenant's UUIDs. |
| An unknown path | `404 OBJECT_UNKNOWN` | The error shape a TEA client can parse |
| Another tenant's scan-derived records, unless its repository is public | absent | An inference drawn from scanning someone's private code is not published |

The 1.0.0 specification asks for `401` with a Bearer challenge when an anonymous caller asks for an object it may not read. The Vulnesis server answers `404` instead, and declares that deviation in its conformance report.

## Reading with a share

A share link opens one record, and what is beneath it, without signing in. Send its token as `X-TEA-Share: <token>` on a first-party read, and download artifacts with a ticket from `POST /shareTicket/{uuid}` as `?ticket=<ticket>`. An organisation granted a record reads it signed in, here and in the Published catalogue. See [Sharing](/tea/publisher/sharing/#opening-a-share-link).

## Scan-derived records

The first-party root also projects your own scan history into TEA objects. These have no access policy of their own: their visibility is the visibility of the git repository they describe.

| What CI last reported for the repository | Visibility |
|---|---|
| `public` | `public`, listed and searchable in the Published catalogue |
| `private` | `private`, readable only by your organisation and organisations it is shared with |
| `internal`, nothing, or any other value | `internal` |

The CLI reads `repository.visibility` from the GitHub Actions event and sends it with every scan. The latest report wins. What GitHub reports for the repository can narrow this, never widen it. A public repository reads as `internal` until your organisation's Vulnesis GitHub App installation includes it. A local run that reports nothing is skipped rather than read as unknown.

Because you made a repository public, its SBOMs, CBOMs, AI BOMs, VEX and findings reports are public, and anyone can read them signed out. Secret-scan reports, the VEX a scan writes when earlier findings disappear, raw manifests and analysis reports stay in your organisation, and findings reports leave as a rebuilt copy without source snippets. See [Records of a public repository](/tea/publisher/access-policies/#records-of-a-public-repository) for what must hold and how to stop.

## CLI credential rules

- Stored credentials always win: environment variables, then credential files, then netrc.
- With none stored, the CLI sends the shared community credential to the open source root only. It never sends it to the first-party root, where it would return the community organisation's own catalogue instead of the public records.
- `-v` prints `tea: using the community credential` on stderr.
- `--server` and `--catalogue` together are an error.
- A `401` is explained: for the open source root, whether your stored key or the built-in credential was refused; for any other server, that it requires credentials. Each says to run `vulnesis auth login`.
- `--catalogue public` is read-only. The publishing commands refuse it.
