---
title: "Access Broker"
nav: "Access Broker"
description: "Put rules and a log in front of Headlamp, Beszel, Traefik, Garage, netdata, the status page and your apps, without handing the browser their secrets."
order: 8
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/nix/modules/access-broker.nix", "onprem-k3s/scripts/access-broker"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
The Access Broker stands in front of apps. For every request it finds out who asks, checks your rules, attaches the app's own secret and logs the decision. The browser never holds the secret, and the app needs no change. It is off by default.

> [!NOTE] Not in release 1.0.0
> The broker's image comes with the next [on-prem release](/onprem/install/images/#releases).

## Turn it on

With [WireGuard](/onprem/networking/break-glass/) on, add to the host file and run `just nixos-switch`:

```nix
onprem.accessBroker.enable = true;
```

It then serves these on the host's tunnel address, to the peers in your host file:

| Page | Address | On when | What the broker does |
|---|---|---|---|
| Headlamp | `http://10.77.0.1:8080` | it [opens without its token](/onprem/observability/cluster/#without-the-token-over-wireguard) | signs the peer in and logs who it was |
| Status page | `http://10.77.0.1:8090` | it is served over WireGuard | logs who opened it. There is still no login |
| Traefik dashboard | `http://10.77.0.1:8083` | the broker is on | holds its login; read only |
| Garage's web admin | `http://10.77.0.1:8084` | the broker is on | holds a token that only reads, or the full one for [its admins](#garages-web-admin) |
| Beszel | `http://10.77.0.1:8085` | it is served over WireGuard | holds the key without which Beszel does not answer the broker |
| netdata | `http://10.77.0.1:19999` | [its dashboard](/onprem/observability/netdata-access/) is served over WireGuard | holds the key without which the dashboard does not answer on the tunnel |

> [!CAREFUL] Every peer is a cluster administrator
> With Headlamp behind the broker, every WireGuard peer in the host file is a full administrator of the cluster, with no further login, and the broker holds that credential. List only machines for which that is right.

A peer with [`netdata = false`](/onprem/observability/netdata-access/#wireguard) does not get netdata through the broker either, nor one with [`beszel = false`](/onprem/observability/beszel/#open-it) Beszel, and the refusal is in [the log](#the-log). The rule goes by device, not person: of two peers with one `email`, one can be let in and the other not. With the setting false on every peer, nobody gets in.

`just headlamp`, `just beszel`, `just status-page` and `just netdata` go over SSH and not through the broker, so they work when it is down.

## Garage's web admin

Every peer sees the [object store](/onprem/components/object-store/)'s buckets, keys, admin tokens and the state of its disk. They cannot change anything, and never see the secret of a key. Name those who may do both, by the peer's `email`, or by its `name` when it has none:

```nix
onprem.accessBroker.garage.admins = [ "ana@example.com" "build-box" ];
```

> [!CAREFUL] An admin can delete a bucket with all that is in it
> That includes the bucket that holds your Postgres backups, when [backups go to Garage](/onprem/administer/backup-mirror/). With nobody named, the broker holds only a token that reads. The page still shows its buttons to everybody, and Garage refuses them.

## Try it beside what you have

Give the broker other ports first, and the addresses you use now keep working:

```nix
onprem.accessBroker = { enable = true; headlamp.port = 8081; status.port = 8092; netdata.port = 19997; };
```

Each page has `enable` and `port` under `onprem.accessBroker.headlamp`, `status`, `traefik`, `garage`, `beszel` and `netdata`. The broker uses port 19998 of the tunnel address for Beszel and netdata, so keep that one free.

## Who a peer is

A peer is known by its WireGuard key. With `email` it is that person, on every machine of theirs. Without, it is a machine with the peer's name:

```nix
onprem.wireguard.peers = [
  { name = "ana-laptop"; email = "ana@example.com"; publicKey = "..."; allowedIPs = [ "10.77.0.2/32" ]; }
  { name = "build-box"; publicKey = "..."; allowedIPs = [ "10.77.0.3/32" ]; }
];
```

## Your own apps

Name the port, then describe the app, the secret it needs and who may use it. This puts a wiki at `http://10.77.0.1:8100` and lets every peer read it:

```nix
onprem.accessBroker = {
  ports = [ 8100 ];
  documents = [
    { apiVersion = "vulnetix.com/v1"; kind = "AccessProvider"; metadata.name = "wiki";
      spec.credential = { vaultEntry = "wiki-token"; as = "bearer"; }; }
    { apiVersion = "vulnetix.com/v1"; kind = "AccessApp"; metadata.name = "wiki";
      spec = { hosts = [ "10.77.0.1:8100" ]; upstream.url = "http://wiki.tools.svc.cluster.local";
               providers = [ "wiki" ]; methods = [ "tunnel" ]; requireFirstVisit = true; }; }
    { apiVersion = "vulnetix.com/v1"; kind = "AccessRule"; metadata.name = "wiki-readers";
      spec = { effect = "allow"; apps = [ "wiki" ]; request.methods = [ "GET" ]; }; }
  ];
};
```

- Without an allow rule nobody gets in, and a deny wins over an allow.
- The sign-in methods `tunnel` (WireGuard) and `none` are there already. `AccessAuthMethod` documents add address ranges, OIDC, header keys or HMAC. Identity provider sign-ins start and end at `onprem.accessBroker.origin`.
- Never write a secret in a document. `wiki-token` is the `ACCESS_SECRET_WIKI_TOKEN=` line of the secrets file. After changing it, run `just access-broker deploy`.
- A mistake in the documents fails the step `access-broker`, which names it. The configuration from before stays in use.

## Day to day

| Command | What it does |
|---|---|
| `just access-broker` | shows the service and the configuration in use |
| `just access-broker apply -dry-run` | shows whether the file on the host would change anything |
| `just access-broker requests` | lists what people who were refused have asked for |
| `just access-broker check-log` | shows whether a record of the log was changed or removed |
| `just access-broker headlamp-reset` | makes a new Headlamp credential; the old one stops working at once |

## The log

The table `AccessBrokerLog` in your database holds one record for each request, with every check and its result, and never a secret. Each record holds a hash over the one before it, and the broker can add records but not change or remove them. Nothing deletes old records yet.

## Related

- [Headlamp and the cluster](/onprem/observability/cluster/): what each peer can do there.
- [Status page access](/onprem/observability/status-access/): the other ways to open the status page.
- [Management plane](/onprem/networking/management-plane/): SSH and the dashboards.
