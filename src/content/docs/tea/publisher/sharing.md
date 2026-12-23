---
title: Sharing a TEA record
nav: Sharing
description: Share one TEA record outside your organisation with a share link or a named grant, revoke it, and open a shared record in Resolve or through the API.
order: 5
sources: [vdb-site/docs/tea/sharing.md, vdb-site/api/internal/handler/tea_share.go, vdb-site/api/internal/handler/tea_routes.go, vdb-site/api/internal/handler/tea_publisher_handlers.go, website/src/components/tea/TeaShareDialog.vue, website/src/components/tea/TeaActions.vue, website/src/composables/useTeaShareDownload.ts, website/index.html]
checked: [vdb-site@257b562, website@117c32a7]
updated: 23 Dec 2026
---

Sharing lets somebody outside your organisation read one record, and what is beneath it, without changing its [access level](/tea/publisher/access-policies/#levels). Nothing `internal` is ever shared.

## What each record allows

| Record | Level | Share |
|---|---|---|
| Published | `public` | None needed. Copy the address. |
| Published | `private` or `shared` | A share link. It opens without signing in. |
| Page from a public repository | `public` | None needed. Copy the address. See [Records of a public repository](/tea/publisher/access-policies/#records-of-a-public-repository). |
| Page from a private repository | `private` | A grant to named organisations, whose members sign in |
| Published, or from a repository | `internal` | None. Copy the address for members of your own organisation. |

A share covers its object and what is beneath it. A link to a release does not open its product, and a link to a product does not open its components.

The level is checked on every read. Making a record `internal` closes the shares already handed out; opening it again reopens them, unless they were revoked.

Secret-scan reports, the VEX a scan writes when earlier findings disappear, raw manifests and analysis reports are never shared. A findings report from a private repository reaches the organisations it is shared with as a [rebuilt copy](/tea/publisher/access-policies/#findings-reports-outside-your-organisation), without source snippets.

`GET /accessPolicy/{uuid}` says which applies in `shareable`: `open`, `link`, `organizations` or `none`.

## Sharing in Resolve

Sharing needs the Pro plan or above, and the **Share** button shows only to Pro publishers.

1. Open your own product, component, product release, component release or artifact page in Resolve and select **Share**.
2. For a published record, add a label and an expiry if you want them, then select **Create share link**. Select **Copy share link** and send it.
3. For a page from a private repository, name the organisation and select **Grant access**. Send its members the address of the page.

For a public or internal record the dialog offers only the address of the page.

The dialog lists existing shares under **Shares in place**, or **Organisations with access** for a page from a private repository, each with **Revoke**.

## Limits

| Limit | Value |
|---|---|
| Label and expiry | Optional. An expiry runs to the end of that day, UTC. |
| Share link token | Shown once. If it is lost, revoke the link and create another. |
| Shares per object | 100. Another is refused with `409`. |
| A new grant | Takes effect within a minute |

## Revoking

Select **Revoke** beside the share, or call `DELETE /shares/{uuid}`. Revoking works on any plan. A link stops working at once; an organisation loses access within a minute.

An unknown, expired or revoked link answers the same `404` as a record that does not exist.

## Opening a share link

A share link is the page's address followed by `#share=<token>`. Opened signed out, it shows the page. The page takes the token out of the address bar at once and holds it for that browser tab. The token never appears in a request URL or body: reads send it in the `X-TEA-Share` header.

An organisation with a grant signs in and opens the page's address. Granted records also appear in its [Published catalogue](/tea/consume/catalogues-and-auth/#published-catalogue).

## API

The share operations are served at `https://www.vulnes.is/tea/v1` and `https://www.vulnes.is/tea/v0.4.0`.

| Operation | Who | Notes |
|---|---|---|
| `POST /shares` | Owner, Pro plan or above | `kind` (`link` or `organization`), `objectUuid`, optional `expiresAt`. `label` for a link; `organizationUuid` and `organizationName` for an organisation. A link's `token` is in this answer only. |
| `GET /shares?objectUuid=` | Owner | Every share in place, expired ones included. Never a token. |
| `DELETE /shares/{uuid}` | Owner, any plan | `204` |
| `POST /shareTicket/{uuid}` | Whoever holds the link | Takes the token in `X-TEA-Share` and answers a `ticket` for one artifact |

To read with a link, send `X-TEA-Share: <token>` on any read. A download link cannot carry a header, so ask `POST /shareTicket/{uuid}` for a ticket and add `?ticket=<ticket>` to the artifact's download address. A ticket lasts five minutes and ends when its link is revoked.

A refusal to share is a `409` with a sentence saying why. Answers to a request that carries a link or a ticket are `private, no-store`.
