---
title: "Cluster view: Headlamp and commands"
nav: "Cluster and commands"
description: "See what the cluster is running with Headlamp and the just recipes: processors, jobs, pods, logs, and the state of each stack part."
order: 4
sources: ["onprem-k3s/nix/modules/observability.nix", "onprem-k3s/justfile", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/k8s-events"]
checked: ["onprem-k3s@90bddd3"]
updated: "30 Dec 2026"
---
The cluster's state is visible two ways: Headlamp in a browser, and `just` recipes on the command line. Both go through SSH, and Headlamp also answers [WireGuard](/onprem/networking/break-glass/) peers. The Kubernetes API is not open to the network.

## Headlamp

Headlamp is a web view of Kubernetes: workloads, jobs, logs and events. Its Vulnesis section adds pages for the health of the stack, the processors and what they recorded, your organizations and their keys, both firewalls, the AI models, what waits for your decision, the ways into the host and its settings.

| | |
|---|---|
| Open | `just headlamp`, then `http://headlamp.localhost:8080`. The recipe prints a login token, then holds an SSH tunnel open; Ctrl-C closes it |
| Another local port | `just headlamp PORT` |
| Listens on | inside the cluster; with WireGuard on, also the host's tunnel address |
| Over WireGuard | `http://10.77.0.1:8080` (the host's `onprem.wireguard.address`), for listed peers only, with no SSH session. It opens [without the token](#without-the-token-over-wireguard). On with `onprem.wireguard.enable`; `onprem.observability.headlamp.wireguard = false` turns it off |
| On your tailnet | with Tailscale enabled: HTTPS on the host's tailnet name, port 8443 (`onprem.observability.headlamp.tailnetPort`). It still asks for the login token |
| Setting | `onprem.observability.headlamp.enable`, on unless set to false |
| Hosts | NixOS only |

With the [Access Broker](/onprem/networking/access-broker/) on, it serves Headlamp to WireGuard peers, with rules and a log.

The login token grants full control of the cluster. Treat it as a credential: do not paste it into chat or tickets.

Use `headlamp.localhost`, not `localhost`. To a browser every port of one host name is the same site, so with `localhost` a page on another local port could use your Headlamp session.

### Without the token, over WireGuard

```nix
onprem.observability.headlamp.wireguardAutoLogin = false;   # ask for the token
```

By default, `http://10.77.0.1:8080` opens signed in for every listed WireGuard peer. A proxy on the host adds the token, so the browser never holds it and there is nothing to paste again. While Headlamp restarts, the proxy holds requests for up to 90 seconds.

The WireGuard key is the login: every program on a peer's machine is then a full administrator of the cluster. List only machines for which that is right, and remove a peer that should lose access. The proxy refuses requests that another website sends through the browser, and it answers only at the tunnel address, not at a DNS name for it. `just headlamp` and your tailnet still ask for the token. The line above makes WireGuard peers give it too.

### Health

| Part of the page | Shows | You can |
|---|---|---|
| Host | its WAN IPv4 and IPv6 addresses, WireGuard, Tailscale and SSH | |
| Parts | the database, API, object store and each optional part: running, stopped, not ready and why, and [where each one answers](#where-each-part-answers) | |
| Checks | the last result of each check of the [status page](/onprem/observability/status-access/) | |
| Database backups | the last base backup, how far back you can restore, the latest runs and their errors, the mirror | start a base backup, as `just backup now` does |
| Certificates | names, expiry, renewal, and why one is not issued | |
| Notifications | the rules that loaded and those that were refused | see which rules an event matches, or send a test |

#### What the host reports

The cluster cannot see the host's addresses, SSH keys or WireGuard peers. On NixOS, the unit `onprem-host-report` writes them every minute to the ConfigMap `headlamp/vulnesis-host`, with SSH key fingerprints and the names of the credentials that are set, never a value.

Behind NAT the host cannot know the address the internet sees, so once an hour it asks `https://one.one.one.one/cdn-cgi/trace`. To send nothing out for this:

```nix
onprem.observability.headlamp.operations.publicAddressLookup = false;
```

#### Where each part answers

For a running part, the column Detail lists:

- its public and private names, the addresses of the host that serve them and who may connect (`api.httpAllow`, `db.allow`);
- the Cloudflare Tunnel routes to it, and for the status page the ways over WireGuard, your tailnet and SSH;
- its Service inside the cluster: name, port and address.

An entrance open to everyone is marked Private when the host has only private addresses: the internet reaches it only if a router forwards to it.

The cluster cannot know a name that something outside it serves, such as a load balancer, a proxy or a tunnel whose routes are set in the Cloudflare dashboard. Declare those in the host file:

```nix
onprem.observability.headlamp.operations.addresses.api = [
  { at = "https://api.example.com"; via = "through our load balancer"; }
  { at = "api.internal.example.com:8443"; public = false; via = "office network"; }
];
```

The parts are `database`, `api`, `object-store`, `package-firewall`, `ai-firewall`, `notifications` and `status`. `public` is true unless you set it to false. Everyone who can sign in to Headlamp sees these entries, so put no secret in them.

### Monitoring

What [Beszel](/onprem/observability/beszel/) sees of the host, read once a minute: CPU, memory and disk, how many checks pass, and one list of what needs attention: alerts, failing checks with the reason, failed services, containers and drives that are not well. It links to Beszel, and to Netdata when that is on. It changes nothing.

### The Access page

Access lists every way in and every credential the install uses, in one place. It shows no value and changes nothing itself: for each item it gives the line for the host file or the command to run, and opens the page that manages a key.

| Part | Shows |
|---|---|
| Ways in | SSH keys and sessions, WireGuard peers, Tailscale |
| Credentials | each one set, not set, or in the cluster only, and where it comes from |

Use it to check who can log in after an administrator leaves, to find which optional credential is missing before you turn a part on, or to see which WireGuard peers the host has.

### Processors

Every processor of the release, with its state, what it is waiting for, its schedule, last success and recent runs.

![The Processors page of the Vulnesis section in Headlamp: counts of processors on, running and failed, then each one with its state, schedule, last success and actions](/img/onprem-headlamp-processors-dark.webp)

| Action | Effect |
|---|---|
| Run now | starts one run at once; the schedule stays as it is |
| Turn off, Turn on | stops the schedule or resumes it. A run in progress goes on to its end |
| Schedule | sets your own five-field cron, in UTC |
| Clear override | goes back to your settings |

A change is an override. It wins over [your processor settings](/onprem/administer/customisation/#processors), takes effect at once, and stays through every apply and switch until you clear it. `just proc override` lists, sets and clears them on the command line.

An override never starts a processor that lacks a credential, or one that needs the sandbox or a key service. During a database ingest it is saved and takes effect afterwards.

### Feeds and checkpoints

What the processors recorded in the database: the checkpoint of each source, archives and the files in them that failed, logged requests, and AI enrichment outcomes. It only reads. `just feeds` prints the same. Some processors mark each package, file or record they have handled: more than 50 such marks are one line, such as `dep_visited:*`, with their number.

### Organizations

Your organizations, the people, teams and pipelines in them, their plan, and since when each has an API key.

| Action | The same command |
|---|---|
| Add organization, Add member | `just org-add`, `just member-add` |
| Create, rotate or revoke a key | `just org-key` |

A new key is shown once and is in no log. A rotated or revoked key stops working within a minute.

### Package Firewall and AI Firewall

One page for each firewall you have installed. They do what [`just firewall`](/onprem/components/package-firewall/) and [`just ai-firewall`](/onprem/components/ai-firewall/) do.

| Page | Shows and changes | Also shows |
|---|---|---|
| Package Firewall | policy, mirrors, allow and deny lists | seven days of numbers, the latest decisions |
| AI Firewall | policy, providers and their keys, models, rules, what waits for review | seven days of numbers, the latest requests |

- What the policy file sets has no button. Change it in the file.
- With more than one organization, the page asks which one's policy you want.
- A provider's key is sealed in your database, and no page, command or log shows it again.
- A mirror address with a login in it goes in the policy file. The arguments of a command are in the audit log.

The pages look for the API and both firewalls in the namespace `vdb-app`, where the stack installs them. If you deploy one of them yourself in the same cluster, name its place:

```nix
onprem.observability.headlamp.operations.services."vdb-firewall" = {
  namespace = "platform";
  app = "package-firewall";   # its Deployment, container and the pods' "app" label
};
```

Use `"vdb-ai-firewall"` for the AI Firewall, or `"vdb-api"` for the API. With [`onprem.api.enable = false`](/onprem/administer/customisation/#domain-tls-and-access), the pages that read through the API need `"vdb-api"` set this way. The page then manages that deployment, and shows no `just` command beside an action.

### AI enrichment

The model that each enrichment activity calls on your AI gateway, whether it is on, and its calls and tokens of the last day. You can set the model and turn an activity on or off, as `just models` does. The processors read it at every run, so a change needs no restart.

### Corrections

What your processors leave for a person to decide. `just corrections` does the same.

| List | What it holds | What you can do |
|---|---|---|
| Held malware scans | package versions in which your scanners found something, but not enough to report them as malware | read what the scan found, then mark it as harmless: the same files are not reported later |
| Exploits without an advisory | exploits that name no vulnerability your database holds, so no finding shows them | link one to its advisories, or take it off the list |
| Decided here | what was decided on this page or with `just corrections` | undo it |

A held package is not blocked. To block it, deny it in the [Package Firewall](/onprem/components/package-firewall/). Marking a scan as harmless does not clear the package either: what other sources report about it still counts.

An exploit can be linked only to an advisory that is in your database. If its source changes an exploit you took off the list, it comes back.

Weaknesses, CVSS scores and affected products cannot be corrected here, because the next import writes them again.

### Settings

The `onprem.*` options the host runs with, each as a line for `hosts/NAME.nix`, and whether it comes from your host file or is the default. Nothing can be changed here: edit the host file and run `just nixos-switch`. No secret is listed, and an address with a login in it is left out.

### Which release the pages need

Feeds and checkpoints, Organizations, AI enrichment and Corrections work through the VDB API's pod, so the API must be running. With a release that is too old for a page, the page says so; update `onprem.images.vdbApiTag`.

### Access and audit

There is one login token. Everyone who holds it, and every WireGuard peer unless `wireguardAutoLogin` is false, is a full administrator. When someone who knows it leaves, run `just headlamp-token-reset`: the old token stops working at once. Deleting only its Secret does not help, because Kubernetes makes the same token again.

The host records every change, and every command run in a pod, made with that token or with `kubectl` on the host. The log is `/var/lib/rancher/k3s/server/logs/audit.log`, readable by root only, kept for 30 days and 500 MB at most. It holds who, when and what, with the arguments of a command, and never the content of an object. Everyone who uses the shared token appears under one name.

### Your own pages

To add a Headlamp plugin of your own, name a directory that holds its built `main.js` and `package.json` in the host file, then run `just nixos-switch`:

```nix
onprem.observability.headlamp.extraPlugins.our-pages = ./our-pages/dist;
```

The plugin goes in the ConfigMap `headlamp/headlamp-plugin-our-pages`, and Headlamp restarts when `main.js` has changed. The name takes up to 42 lower-case letters, digits and dashes, and the files must fit in a ConfigMap (under 1 MiB).

A plugin acts with the login token you give Headlamp, so add only code you trust.

### Views


The rest of Headlamp shows the cluster itself. What to look at:

| View | Namespace | Why |
|---|---|---|
| CronJobs | `vdb-proc` | one per processor: its schedule, whether it is suspended, and its last run |
| Jobs | `vdb-proc` | failed runs and their logs |
| Pods | `vdb-app` | the VDB API: restarts, and pods waiting for an image |
| Pods | all | anything not running |
| Events | `vdb-proc` | runs the processor budget refused: the budget is a quota, and a run that does not fit is not created until capacity frees |

## Events as notifications

The events Headlamp shows are sent to the [notification service](/onprem/components/notifications/), so a failure reaches you without anyone looking. This is on by default, and runs whether or not Headlamp is open. Nothing leaves your network until you name a recipient.

1. Add the recipient's credential to the secrets file, and name the recipient `ops` ([Set up notifications](/onprem/administer/notifications/)). On NixOS you can declare it in the host file:

   ```nix
   environment.etc."onprem-k3s/notify/recipients.yaml".text = ''
     recipients:
       ops: {type: slack, token_env: NOTIFY_SLACK_TOKEN, channel_env: NOTIFY_SLACK_CHANNEL}
   '';
   ```

2. Run `just nixos-switch`. `just notify rules` then counts the six shipped rules.

| Shipped rule | Tells you about |
|---|---|
| `pod.back_off` | crash loops and failing image pulls |
| `job.backoff_limit_exceeded` | a job that failed for good, including one that ran out of memory |
| `pod.failed_scheduling`, `pod.evicted` | a pod with nowhere to run, or put off the node |
| `node.system_oom`, `node.node_not_ready` | the host out of memory, or not ready |

Once a minute, every event, Normal and Warning, is posted as `kubernetes.<kind>.<reason>.raised`: a `BackOff` on a Pod is `kubernetes.pod.back_off.raised`. An event that no rule matches is dropped. To change a shipped rule, write your own with the same `id`; with `enabled: false` it is silenced. `pod.unhealthy` and `pod.failed_mount` also fire while the host is switching, and `job.failed_create` whenever the processor budget holds a job back, so they are not shipped.

| | |
|---|---|
| Repeats | an event is posted once, and again when it has recurred, at most hourly |
| Outage | what the service does not accept is tried again while the cluster still holds the event, about an hour |
| First run | records what is already there and sends nothing |
| Turn off | `onprem.observability.events.notify = false` |
| A service elsewhere | `onprem.observability.events.envFile`, a file with `NOTIFY_URL=` and `NOTIFY_TOKEN=` lines |
| Check | `sudo journalctl -u onprem-k8s-events` on the host shows how many were sent |
| Other Linux | run `scripts/k8s-events` with `bash` from root's cron each minute |

## Commands

Each runs from your workstation with `HOST` set.

| Command | Shows |
|---|---|
| `just nixos-status` | the state of each stack part and the end of the deploy log |
| `just logs` | the live logs of the stack parts and k3s |
| `just feeds` | what the processors recorded: checkpoints, archives, enrichment outcomes |
| `just proc status` | every processor: schedule, state, last success, and any missing credential |
| `just verify` | a pass or fail for each layer: host, database, object store, API, processors |
| `just verify-from-here` | whether ports 80 and 443 answer from outside the host |
| `just db status` | the database cluster's state |
| `just k get pods -A` | every pod. `just k` passes any kubectl arguments to the host |
| `just disks` | disks, mounts and free space |
| `just notify status` | the [notification service](/onprem/administer/notifications/) and its loaded rules, when it is enabled |

`just verify` takes one layer as an argument: `host`, `db`, `s3`, `api` or `proc`. [Install step 7](/onprem/install/7-go-live/#check) says what each layer proves.

## Reading a failed processor run

1. `just proc status` names the task and when it last succeeded.
2. In Headlamp, open Jobs in `vdb-proc`, pick the failed Job and read its log. On the command line, `just k -n vdb-proc get jobs` lists them and `just k -n vdb-proc logs job/NAME` prints one.
3. The task's [processor page](/onprem/reference/processor-catalogue/) lists its source, its credentials and the conditions under which a run ends early.
4. `just proc run TASK` starts it again now.

A task shown as `suspended: needs KEY` is waiting for a credential: see [install step 7](/onprem/install/7-go-live/#third-party-credentials).

## Related

- [Beszel](/onprem/observability/beszel/): the host under the cluster, and the containers with their history.
- [Checks](/onprem/observability/checks/): what to run and when.
- [Management plane](/onprem/networking/management-plane/): how these commands reach the host.
