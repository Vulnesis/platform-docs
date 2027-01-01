---
title: "Processor catalogue"
nav: "Catalogue"
description: "Every processor in processors.json, with its published and recommended schedule, CPU, memory, credentials and raw API endpoint."
order: 1
sources: ["processors.json@4dd32ad8"]
checked: ["vdb-manager@4dd32ad8"]
generated: true
---
This catalogue lists the 166 enabled processors in vdb-manager's processors.json at `4dd32ad8d2a2`. Schedules are cron in UTC. Recommended schedules come from each processor's page, where the reasoning is given. The live list, with current images, schedules and resources, is [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json); a pinned deployment reads `https://vulnes.is/marketing/downloads/onprem-k3s/processors/<vdb-manager commit>.json`.

Credentials are those a task cannot run without; a task missing one is applied suspended. Optional credentials and AI settings are on each page. A raw endpoint is the route that returns a source record as fetched; see [object store](/onprem/components/object-store/#raw-routes).

## Vulnerability records

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [MITRE CVE List (cvelistV5)](/onprem/processors/mitre-cve-json-processor/)<br>`mitre-cve-json-processor` | `30 0 * * *` | `30 0 * * *` | 0.5 vCPU, 2 GiB | 180 | none | `/v2/raw/mitre-cve/{cveId}` |
| [NIST NVD, recently modified CVEs](/onprem/processors/nist-nvd-modified-json-processor/)<br>`nist-nvd-modified-json-processor` | `30 3/6 * * *` | `30 3/6 * * *` | 0.25 vCPU, 1 GiB | 165 | `NIST_API_KEY` | none |
| [NIST NVD, recently published CVEs](/onprem/processors/nist-nvd-recent-json-processor/)<br>`nist-nvd-recent-json-processor` | `30 0/6 * * *` | `30 0/6 * * *` | 0.25 vCPU, 1 GiB | 165 | `NIST_API_KEY` | none |
| [VulnCheck NVD++ backup](/onprem/processors/vulncheck-nvd-json-processor/)<br>`vulncheck-nvd-json-processor` | `30 8 * * *` | `30 8 * * *` | 1 vCPU, 3 GiB | 300 | `VULNCHECK_TOKEN` | none |
| [ENISA EU Vulnerability Database (EUVD)](/onprem/processors/euvd-json-processor/)<br>`euvd-json-processor` | `0 3 * * *` | `0 3 * * *` | 0.5 vCPU, 1 GiB | 60 | none | `/v2/raw/euvd/{cveId}` |
| [CIRCL Vulnerability-Lookup](/onprem/processors/circl-json-processor/)<br>`circl-json-processor` | `0 1 * * *` | `0 1 * * *` | 0.25 vCPU, 1 GiB | 300 | none | none |
| [VARIoT IoT vulnerability and exploit database](/onprem/processors/variot-json-processor/)<br>`variot-json-processor` | `0 6 * * *` | `0 6,18 * * *` | 0.25 vCPU, 512 MiB | 60 | `VARIOT_API_TOKEN` | none |
| [OSV.dev open source vulnerability database](/onprem/processors/osv-json-processor/)<br>`osv-json-processor` | `30 12 * * *` | `30 12 * * *` | 0.25 vCPU, 2 GiB | 60 | none | `/v2/raw/osv/{cveId}` |
| [Anchore ADP CVE data enrichment](/onprem/processors/anchore-adp-git-processor/)<br>`anchore-adp-git-processor` | `0 7 * * *` | `0 7 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [CISA Vulnrichment](/onprem/processors/vulnrichment-git-processor/)<br>`vulnrichment-git-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 1 GiB | 60 | none | none |
| [CNVD, China National Vulnerability Database](/onprem/processors/cnvd-git-processor/)<br>`cnvd-git-processor` | `0 3 * * TUE` | `0 3 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [FSTEC BDU, Russian Data Bank of Threats and Vulnerabilities](/onprem/processors/fstec-git-processor/)<br>`fstec-git-processor` | `0 4 * * *` | `0 4 * * *` | 0.25 vCPU, 1 GiB | 45 | none | none |
| [Snyk disclosed vulnerabilities](/onprem/processors/snyk-fetch-processor/)<br>`snyk-fetch-processor` | `0 4 * * SAT` | `0 4 * * *` | 0.25 vCPU, 512 MiB | 120 | none | none |
| [Wiz vulnerability database](/onprem/processors/wiz-json-processor/)<br>`wiz-json-processor` | `0 */6 * * *` | `0 */6 * * *` | 0.25 vCPU, 1 GiB | 60 | none | none |
| [Open Cloud Vulnerability Database (Wiz open-cvdb)](/onprem/processors/wizsec-git-processor/)<br>`wizsec-git-processor` | `0 3 * * THU` | `0 3 * * THU` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [NVD deep dive (enrichment gap statistics)](/onprem/processors/nvd-deepdive-processor/)<br>`nvd-deepdive-processor` | `0 11 * * *` | `0 11 * * *` | 0.25 vCPU, 1 GiB | 45 | none | none |
| [Pwno bug disclosures](/onprem/processors/pwno-fetch-processor/)<br>`pwno-fetch-processor` | `45 5 * * *` | as published | 0.25 vCPU, 512 MiB | 10 | none | none |

## Ecosystem advisory databases

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [GitHub Advisory Database](/onprem/processors/ghsa-git-processor/)<br>`ghsa-git-processor` | `30 4 * * *` | `30 */6 * * *` | 0.5 vCPU, 2 GiB | 60 | none | `/v2/raw/ghsa/{cveId}` |
| [GitLab CVE records](/onprem/processors/gitlab-json-processor/)<br>`gitlab-json-processor` | `0 8 * * *` | `0 8 * * *` | 0.5 vCPU, 1 GiB | 30 | none | none |
| [GitLab Gemnasium advisory database](/onprem/processors/gemnasium-git-processor/)<br>`gemnasium-git-processor` | `0 3 * * *` | `0 3 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [OSS-Fuzz vulnerability database](/onprem/processors/ossfuzz-git-processor/)<br>`ossfuzz-git-processor` | `0 4 * * THU` | `0 4 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [PyPA Python advisory database](/onprem/processors/pypi-git-processor/)<br>`pypi-git-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [RustSec advisory database](/onprem/processors/rustsec-git-processor/)<br>`rustsec-git-processor` | `0 4 * * *` | `0 4 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [Haskell security advisories (HSEC)](/onprem/processors/hsec-git-processor/)<br>`hsec-git-processor` | `0 4 * * MON` | `0 4 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [OCaml security advisories (OSEC)](/onprem/processors/ocaml-git-processor/)<br>`ocaml-git-processor` | `0 3 * * MON` | `0 3 * * MON` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [Drupal security advisories](/onprem/processors/drupal-git-processor/)<br>`drupal-git-processor` | `0 4 * * TUE` | `0 4 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [Bitnami vulnerability database](/onprem/processors/bitnami-git-processor/)<br>`bitnami-git-processor` | `30 5 * * *` | `30 5 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [Docker Hardened Images advisories](/onprem/processors/docker-git-processor/)<br>`docker-git-processor` | `0 5 * * *` | `0 5 * * *` | 0.25 vCPU, 1 GiB | 30 | none | none |
| [CleanStart security advisories](/onprem/processors/cleanstart-git-processor/)<br>`cleanstart-git-processor` | `0 3 * * WED` | `0 3 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [Julia General registry malware scan](/onprem/processors/julia-git-processor/)<br>`julia-git-processor` | `45 2 * * *` | `45 2 * * *` | 0.5 vCPU, 1 GiB | 60 | none | none |

## Linux distributions

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [Amazon Linux Security Advisories (ALAS)](/onprem/processors/alas-rss-processor/)<br>`alas-rss-processor` | `0 */6 * * *` | `0 */6 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Alibaba Cloud Linux 2 security advisories](/onprem/processors/alinux2-rss-processor/)<br>`alinux2-rss-processor` | `0 7 * * FRI` | `0 7 * * FRI` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [AlmaLinux OSV advisory database](/onprem/processors/almalinux-git-processor/)<br>`almalinux-git-processor` | `15 3 * * *` | `15 3 * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [Alpine Linux secdb](/onprem/processors/alpine-json-processor/)<br>`alpine-json-processor` | `0 5 * * *` | `0 5 * * *` | 0.5 vCPU, 1 GiB | 60 | none | none |
| [Amazon Linux updateinfo](/onprem/processors/amazon-updateinfo-processor/)<br>`amazon-updateinfo-processor` | `50 5 * * *` | `50 5 * * *` | 0.5 vCPU, 1 GiB | 120 | none | none |
| [Arch Linux Security Tracker](/onprem/processors/arch-security-json-processor/)<br>`arch-security-json-processor` | `30 5 * * *` | `30 5 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Ubuntu Security Notices (Canonical)](/onprem/processors/canonical-git-processor/)<br>`canonical-git-processor` | `30 3 * * *` | `30 3 * * *` | 1 vCPU, 7 GiB | 120 | none | none |
| [Chainguard security feed](/onprem/processors/chainguard-json-processor/)<br>`chainguard-json-processor` | `30 8 * * *` | `30 8 * * *` | 0.5 vCPU, 1 GiB | 60 | none | none |
| [Wolfi security feed](/onprem/processors/wolfi-json-processor/)<br>`wolfi-json-processor` | `0 9 * * *` | `0 9 * * *` | 0.5 vCPU, 1 GiB | 60 | none | none |
| [Gentoo Bugzilla security bugs](/onprem/processors/gentoo-rss-processor/)<br>`gentoo-rss-processor` | `0 7 * * SAT` | `15 */12 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Mageia security advisories (MGASA)](/onprem/processors/mageia-json-processor/)<br>`mageia-json-processor` | `0 7 * * THU` | `0 */6 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Red Hat CSAF advisories and VEX](/onprem/processors/redhat-csaf-processor/)<br>`redhat-csaf-processor` | `30 13 * * *` | `30 13 * * *` | 0.25 vCPU, 1 GiB | 240 | none | none |
| [Red Hat Security Errata RSS feed](/onprem/processors/rhsa-rss-processor/)<br>`rhsa-rss-processor` | `0 */6 * * *` | `0 */6 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Rocky Linux errata (Apollo)](/onprem/processors/rocky-linux-json-processor/)<br>`rocky-linux-json-processor` | `30 14 * * *` | `30 14 * * *` | 0.25 vCPU, 512 MiB | 240 | none | none |
| [SUSE and openSUSE CSAF advisories](/onprem/processors/suse-csaf-processor/)<br>`suse-csaf-processor` | `30 3 * * *` | `30 */6 * * *` | 0.25 vCPU, 1 GiB | 240 | none | none |
| [Linux distribution repository index](/onprem/processors/distro-repo-index-processor/)<br>`distro-repo-index-processor` | `23 */6 * * *` | `23 */6 * * *` | 1 vCPU, 2 GiB | 120 | none | none |

## Package registries

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [crates.io registry (Rust)](/onprem/processors/cargo-json-processor/)<br>`cargo-json-processor` | `45 * * * *` | `45 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [CRAN registry (R)](/onprem/processors/cran-json-processor/)<br>`cran-json-processor` | `10 * * * *` | `10 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [Hex.pm registry (Elixir and Erlang)](/onprem/processors/hex-json-processor/)<br>`hex-json-processor` | `0 * * * *` | `0 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [Maven Central registry (Java)](/onprem/processors/maven-json-processor/)<br>`maven-json-processor` | `25 * * * *` | `5,25,45 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [npm registry malware scanner](/onprem/processors/npm-json-processor/)<br>`npm-json-processor` | `0/30 * * * *` | `0/30 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [NuGet malware scanner](/onprem/processors/nuget-json-processor/)<br>`nuget-json-processor` | `35 * * * *` | `35 * * * *` | 0.5 vCPU, 1 GiB | 55 | none | none |
| [Packagist (Composer) malware scanner](/onprem/processors/packagist-json-processor/)<br>`packagist-json-processor` | `20 * * * *` | `20 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [pub.dev (Dart and Flutter) malware scanner](/onprem/processors/pubdev-json-processor/)<br>`pubdev-json-processor` | `5 * * * *` | `5 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [PyPI malware scanner](/onprem/processors/pypi-json-processor/)<br>`pypi-json-processor` | `0/30 * * * *` | `0/30 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [RubyGems malware scanner](/onprem/processors/rubygems-json-processor/)<br>`rubygems-json-processor` | `40 * * * *` | `*/10 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [Arch User Repository malware scanner](/onprem/processors/aur-fetch-processor/)<br>`aur-fetch-processor` | `50 * * * *` | `50 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [Homebrew formulae, casks and taps malware scanner](/onprem/processors/homebrew-fetch-processor/)<br>`homebrew-fetch-processor` | `0 10 * * *` | `0 10 * * *` | 0.5 vCPU, 1 GiB | 45 | none | none |
| [ConanCenter (C and C++) malware scanner](/onprem/processors/conan-git-processor/)<br>`conan-git-processor` | `15 2 * * *` | `15 2 * * *` | 1 vCPU, 2 GiB | 25 | none | none |
| [Alpine Linux apk package malware scanner](/onprem/processors/alpine-apk-fetch-processor/)<br>`alpine-apk-fetch-processor` | `15 * * * *` | `15 * * * *` | 0.5 vCPU, 1 GiB | 25 | none | none |
| [Go module index malware scan](/onprem/processors/go-json-processor/)<br>`go-json-processor` | `30 * * * *` | `30 * * * *` | 0.5 vCPU, 1 GiB | 55 | none | none |

## Vendor security advisories

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [ABB PSIRT CSAF advisories](/onprem/processors/abb-csaf-processor/)<br>`abb-csaf-processor` | `0 4 * * FRI` | `0 4 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Adobe security bulletins (APSB and APSA)](/onprem/processors/adobe-security-fetch-processor/)<br>`adobe-security-fetch-processor` | `0 6 * * 1` | `0 6 * * 3` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Akamai PSIRT advisories](/onprem/processors/akamai-fetch-processor/)<br>`akamai-fetch-processor` | `0 5 * * SUN` | `0 5 * * 0` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Atlassian Vulnerability Transparency API](/onprem/processors/atlassian-json-processor/)<br>`atlassian-json-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [AWS Security Bulletins](/onprem/processors/aws-security-bulletins-json-processor/)<br>`aws-security-bulletins-json-processor` | `0 13 * * *` | `0 13 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Binarly firmware security advisories](/onprem/processors/binarly-rss-processor/)<br>`binarly-rss-processor` | `0 7 * * WED` | `0 7 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Broadcom VMware security advisories (VMSA) and Tanzu](/onprem/processors/broadcom-vmware-security-fetch-processor/)<br>`broadcom-vmware-security-fetch-processor` | `0 3 * * SUN` | `0 3 * * 0` | 0.25 vCPU, 512 MiB | 90 | none | none |
| [Cisco PSIRT security advisories (CVRF)](/onprem/processors/cisco-cvrf-processor/)<br>`cisco-cvrf-processor` | `0 11 * * *` | `20 18 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Cloudflare security advisories](/onprem/processors/cloudflare-advisories-fetch-processor/)<br>`cloudflare-advisories-fetch-processor` | `0 12 * * *` | `0 12 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Confluent security advisories (CONFSA)](/onprem/processors/confluent-json-processor/)<br>`confluent-json-processor` | `0 5 * * THU` | `0 5 * * THU` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Databricks security bulletins](/onprem/processors/databricks-fetch-processor/)<br>`databricks-fetch-processor` | `0 6 * * SAT` | `0 6 * * SAT` | 0.25 vCPU, 512 MiB | 20 | none | none |
| [DigitalOcean security blog](/onprem/processors/digitalocean-fetch-processor/)<br>`digitalocean-fetch-processor` | `0 5 * * WED` | `0 5 * * WED` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Elastic security announcements (ESA)](/onprem/processors/elastic-rss-processor/)<br>`elastic-rss-processor` | `0 9 * * *` | `0 9 * * *` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Fastly security advisories and commentary](/onprem/processors/fastly-fetch-processor/)<br>`fastly-fetch-processor` | `0 6 * * TUE` | `0 6 * * TUE` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Google Cloud security bulletins](/onprem/processors/gcp-security-bulletins-rss-processor/)<br>`gcp-security-bulletins-rss-processor` | `30 12 * * *` | `30 12 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [HashiCorp security bulletins (full archive)](/onprem/processors/hashicorp-discuss-fetch-processor/)<br>`hashicorp-discuss-fetch-processor` | `0 5 * * FRI` | `0 5 * * FRI` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [HashiCorp security bulletins (HCSEC RSS)](/onprem/processors/hashicorp-hcsec-rss-processor/)<br>`hashicorp-hcsec-rss-processor` | `0 17 * * *` | `0 17 * * *` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [IBM security bulletins](/onprem/processors/ibm-security-bulletins-json-processor/)<br>`ibm-security-bulletins-json-processor` | `0 7 * * *` | `0 7 * * *` | 0.5 vCPU, 2 GiB | 60 | none | none |
| [MongoDB security alerts](/onprem/processors/mongodb-rss-processor/)<br>`mongodb-rss-processor` | `0 6 * * 0` | `0 6 * * 0` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Microsoft Security Response Center (MSRC) CSAF](/onprem/processors/msrc-csaf-processor/)<br>`msrc-csaf-processor` | `0 16 * * *` | `30 19 * * *` | 0.25 vCPU, 512 MiB | 90 | none | none |
| [Microsoft Security Response Center (MSRC) CSAF](/onprem/processors/msrc-csaf-processor/)<br>`msrc-csaf-processor-patch-tuesday` | `0 * * * TUE` | as published | 0.25 vCPU, 512 MiB | 90 | none | none |
| [Microsoft Security Response Center (MSRC) CSAF](/onprem/processors/msrc-csaf-processor/)<br>`msrc-csaf-processor-patch-week` | `0 0/6 * * WED-SAT` | as published | 0.25 vCPU, 512 MiB | 90 | none | none |
| [Nozomi Networks PSIRT advisories](/onprem/processors/nozomi-rss-processor/)<br>`nozomi-rss-processor` | `0 7 * * MON` | `0 7 * * MON` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Oracle Critical Patch Update advisories (CSAF)](/onprem/processors/oracle-cpu-csaf-processor/)<br>`oracle-cpu-csaf-processor` | `0 14 * * SUN` | `0 14 * * WED` | 0.5 vCPU, 1 GiB | 60 | none | none |
| [OVHcloud status incidents for CVEs](/onprem/processors/ovhcloud-json-processor/)<br>`ovhcloud-json-processor` | `0 6 * * THU` | `0 6 * * THU` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Open-Xchange security advisories (CSAF)](/onprem/processors/ox-csaf-processor/)<br>`ox-csaf-processor` | `0 3 * * SAT` | `0 3 * * SAT` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Salesforce security advisories](/onprem/processors/salesforce-advisories-rss-processor/)<br>`salesforce-advisories-rss-processor` | `0 5 * * SAT` | `0 5 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [SAP Security Patch Day](/onprem/processors/sap-patch-day-fetch-processor/)<br>`sap-patch-day-fetch-processor` | `0 16 * * TUE` | `0 16 * * TUE` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [ServiceNow security advisories](/onprem/processors/servicenow-kb-fetch-processor/)<br>`servicenow-kb-fetch-processor` | `0 6 * * FRI` | `0 6 * * FRI` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [SICK PSIRT advisories](/onprem/processors/sick-psirt-rss-processor/)<br>`sick-psirt-rss-processor` | `0 7 * * TUE` | `0 7 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Siemens ProductCERT CSAF advisories](/onprem/processors/siemens-csaf-processor/)<br>`siemens-csaf-processor` | `0 3 * * FRI` | `0 3 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Snowflake security bulletins](/onprem/processors/snowflake-fetch-processor/)<br>`snowflake-fetch-processor` | `0 6 * * MON` | `0 6 * * MON` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Tailscale security bulletins](/onprem/processors/tailscale-rss-processor/)<br>`tailscale-rss-processor` | `0 6 * * SUN` | `0 6 * * SUN` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Tenable CVE feeds](/onprem/processors/tenable-rss-processor/)<br>`tenable-rss-processor` | `0 7 * * *` | `0 */6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Tencent Blade Team advisories](/onprem/processors/tencent-blade-fetch-processor/)<br>`tencent-blade-fetch-processor` | `0 4 * * SUN` | `0 4 * * SUN` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Twilio security advisories](/onprem/processors/twilio-fetch-processor/)<br>`twilio-fetch-processor` | `0 5 * * TUE` | `0 5 * * TUE` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Vercel security bulletins](/onprem/processors/vercel-security-bulletins-fetch-processor/)<br>`vercel-security-bulletins-fetch-processor` | `0 5 * * MON` | `0 5 * * *` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Zoom security bulletins](/onprem/processors/zoom-fetch-processor/)<br>`zoom-fetch-processor` | `0 6 * * WED` | `0 6 * * WED` | 0.25 vCPU, 512 MiB | 15 | none | none |

## Government and CERT advisories

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [ACSC alerts (Australian Cyber Security Centre)](/onprem/processors/acsc-rss-processor/)<br>`acsc-rss-processor` | `30 15 * * *` | `30 3,15 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CERT.at security warnings](/onprem/processors/cert-at-rss-processor/)<br>`cert-at-rss-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [AUSCERT security bulletins](/onprem/processors/cert-au-rss-processor/)<br>`cert-au-rss-processor` | `0 6 * * *` | `0 6,18 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Canadian Centre for Cyber Security advisories](/onprem/processors/cert-ca-rss-processor/)<br>`cert-ca-rss-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CERT-EU security advisories](/onprem/processors/cert-eu-rss-processor/)<br>`cert-eu-rss-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CSIRT Italia advisories (ACN)](/onprem/processors/cert-it-rss-processor/)<br>`cert-it-rss-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [JVN iPedia (JVNDB) advisories](/onprem/processors/cert-jp-rss-processor/)<br>`cert-jp-rss-processor` | `30 10 * * *` | `30 10 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CERT.LV advisories (Latvia)](/onprem/processors/cert-lv-rss-processor/)<br>`cert-lv-rss-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CNCS security alerts (CERT.PT, Portugal)](/onprem/processors/cert-pt-rss-processor/)<br>`cert-pt-rss-processor` | `0 6 * * *` | `0 6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CERT-SE advisories (Sweden)](/onprem/processors/cert-se-rss-processor/)<br>`cert-se-rss-processor` | `0 6 * * *` | `0 6,18 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [TWCERT/CC vulnerability notes (Taiwan)](/onprem/processors/cert-tw-fetch-processor/)<br>`cert-tw-fetch-processor` | `0 6 * * *` | `0 10 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CERT-UA alerts and campaign reports (Ukraine)](/onprem/processors/cert-ua-rss-processor/)<br>`cert-ua-rss-processor` | `0 8 * * *` | `0 8,20 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CISA cybersecurity advisories (CERT-US)](/onprem/processors/cert-us-rss-processor/)<br>`cert-us-rss-processor` | `0 5 * * *` | `0 5,17 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CERT-Bund (BSI) CSAF advisories](/onprem/processors/certbund-csaf-processor/)<br>`certbund-csaf-processor` | `30 13 * * *` | `30 13 * * *` | 0.5 vCPU, 1 GiB | 60 | none | none |
| [CERT/CC vulnerability notes](/onprem/processors/certcc-json-processor/)<br>`certcc-json-processor` | `30 6 * * *` | `30 6 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [CERT-FR alerts and advisories](/onprem/processors/certfr-json-processor/)<br>`certfr-json-processor` | `0 1 * * *` | `0 1 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [NCSC-FI vulnerability summaries, alerts and notices (Finland)](/onprem/processors/ncsc-fi-rss-processor/)<br>`ncsc-fi-rss-processor` | `0 6 * * *` | `0 6,18 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [NCSC-NL CSAF advisories](/onprem/processors/ncsc-nl-csaf-processor/)<br>`ncsc-nl-csaf-processor` | `0 13 * * *` | `0 13 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [ISC security advisories (BIND, Kea, DHCP, Stork)](/onprem/processors/isc-rss-processor/)<br>`isc-rss-processor` | `30 11 * * *` | `30 11 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [CERT-IL (Israel) CVE advisories](/onprem/processors/cert-il-fetch-processor/)<br>`cert-il-fetch-processor` | `10 6 * * *` | as published | 0.5 vCPU, 2 GiB | 30 | none | none |

## Known exploited and threat activity

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [CISA Known Exploited Vulnerabilities catalogue](/onprem/processors/cisa-kev-json-processor/)<br>`cisa-kev-json-processor` | `30 1 * * *` | `30 1 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [ENISA EU Known Exploited Vulnerabilities catalogue](/onprem/processors/eukev-json-processor/)<br>`eukev-json-processor` | `30 8 * * *` | `30 8 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [VulnCheck KEV](/onprem/processors/vulncheck-kev-json-processor/)<br>`vulncheck-kev-json-processor` | `0 */6 * * *` | `0 */6 * * *` | 0.25 vCPU, 1 GiB | 60 | `VULNCHECK_TOKEN` | none |
| [Vulnesis KEV catalogue (derived)](/onprem/processors/vulnetix-kev-processor/)<br>`vulnetix-kev-processor` | `30 10 * * *` | `30 10 * * *` | 0.5 vCPU, 1 GiB | 45 | none | none |
| [CrowdSec honeypot sightings](/onprem/processors/crowdsec-json-processor/)<br>`crowdsec-json-processor` | `30 20 * * *` | `30 20 * * *` | 0.25 vCPU, 512 MiB | 60 | `CROWDSEC_APIKEY` | none |
| [Shadowserver honeypot exploitation dashboard](/onprem/processors/shadowserver-dashboard-processor/)<br>`shadowserver-dashboard-processor` | `5 */6 * * *` | `5 */6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Google Project Zero 0-day in the wild tracker](/onprem/processors/gpz-0day-itw-gsheet-processor/)<br>`gpz-0day-itw-gsheet-processor` | `0 5 * * *` | `0 5 * * *` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Malicious package registry exposure (deps.dev)](/onprem/processors/enrich-malware-exposure-fetch/)<br>`enrich-malware-exposure-fetch` | `0 * * * *` | `0 * * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [Malware IOC STIX feed publisher](/onprem/processors/malscan-stix-processor/)<br>`malscan-stix-processor` | `0/15 * * * *` | `10 * * * *` | 0.25 vCPU, 512 MiB | 5 | none | none |
| [OpenSSF malicious packages](/onprem/processors/oss-malware-git-processor/)<br>`oss-malware-git-processor` | `0 3 * * *` | `20 */6 * * *` | 0.5 vCPU, 2 GiB | 60 | none | none |
| [OpenSourceMalware.com threats](/onprem/processors/osm-json-processor/)<br>`osm-json-processor` | `20 * * * *` | `20 * * * *` | 0.25 vCPU, 512 MiB | 55 | `OSM_API_TOKEN` | none |
| [MISP Galaxy threat actors](/onprem/processors/misp-galaxy-json-processor/)<br>`misp-galaxy-json-processor` | `30 3 * * *` | `30 3 * * *` | 0.25 vCPU, 512 MiB | 10 | none | none |

## Exploits and detection content

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [CXSecurity World Laboratory of Bugtraq](/onprem/processors/cxsecurity-rss-processor/)<br>`cxsecurity-rss-processor` | `40 9 * * *` | `40 9 * * *` | 0.25 vCPU, 512 MiB | 60 | none | `/v2/exploits/{exploitUuid}/archive` |
| [GitHub proof-of-concept discovery](/onprem/processors/github-poc-processor/)<br>`github-poc-processor` | `0 4 * * *` | `0 4 * * *` | 0.5 vCPU, 1 GiB | 90 | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` | `/v2/exploits/{exploitUuid}/archive` |
| [Pull-request diff exploitability scan](/onprem/processors/prdiff-exploit-json-processor/)<br>`prdiff-exploit-json-processor` | `0 * * * *` | `0 * * * *` | 0.5 vCPU, 1 GiB | 30 | none | none |
| [Exploit to vulnerability relink](/onprem/processors/exploit-cve-relink-processor/)<br>`exploit-cve-relink-processor` | `45 3 * * *` | `45 11 * * *` | 0.25 vCPU, 512 MiB | 20 | none | none |
| [Community Snort rulesets on GitHub](/onprem/processors/community-snort-processor/)<br>`community-snort-processor` | `0 9 * * *` | `0 9 * * 1` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Community Suricata rulesets on GitHub](/onprem/processors/community-suricata-snort-processor/)<br>`community-suricata-snort-processor` | `0 10 * * *` | `0 10 * * 1` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Emerging Threats Open ruleset](/onprem/processors/emergingthreats-snort-processor/)<br>`emergingthreats-snort-processor` | `0 8 * * *` | `0 8 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [YARA rules from GitHub](/onprem/processors/github-yara-fetch-processor/)<br>`github-yara-fetch-processor` | `0 6 * * *` | `0 6 * * *` | 0.5 vCPU, 1 GiB | 50 | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` | `/v2/exploits/{exploitUuid}/archive` |
| [Nuclei templates and Exploit-DB lookup](/onprem/processors/enrich-nuclei-fetch/)<br>`enrich-nuclei-fetch` | `0 * * * *` | `0 * * * *` | 0.5 vCPU, 1 GiB | 45 | none | `/v2/exploits/{exploitUuid}/archive` |
| [Nmap NSE scripts on GitHub](/onprem/processors/enrich-nse-fetch/)<br>`enrich-nse-fetch` | `0 3 * * *` | `0 3 * * *` | 0.5 vCPU, 1 GiB | 50 | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` | `/v2/exploits/{exploitUuid}/archive` |
| [Exploit text embeddings](/onprem/processors/enrich-exploit-embed/)<br>`enrich-exploit-embed` | `*/30 * * * *` | `*/30 * * * *` | 0.25 vCPU, 512 MiB | 10 | none | none |
| [HackerOne Hacktivity disclosed reports](/onprem/processors/hackerone-json-processor/)<br>`hackerone-json-processor` | `15 6 * * *` | `15 6 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Bugcrowd CrowdStream submissions and disclosures](/onprem/processors/bugcrowd-json-processor/)<br>`bugcrowd-json-processor` | `30 6 * * *` | `30 6 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [Trend Micro Zero Day Initiative advisories](/onprem/processors/zdi-rss-processor/)<br>`zdi-rss-processor` | `0 */6 * * *` | `0 */6 * * *` | 0.25 vCPU, 512 MiB | 60 | none | none |
| [New commits of known repositories](/onprem/processors/repo-head-json-processor/)<br>`repo-head-json-processor` | `0/15 * * * *` | as published | 0.5 vCPU, 1 GiB | 14 | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` | none |
| [Commits that add or fix vulnerabilities](/onprem/processors/code-change-git-processor/)<br>`code-change-git-processor` | `5/15 * * * *` | as published | 1 vCPU, 2 GiB | 14 | none | none |
| [AI proof-of-concept sessions](/onprem/processors/aipoc-session-processor/)<br>`aipoc-session-processor` | `0 * * * *` | as published | 0.25 vCPU, 512 MiB | 60 | none | none |

## Scoring, lifecycle and enrichment

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [FIRST EPSS scores (API gap fill)](/onprem/processors/enrich-first-epss-json/)<br>`enrich-first-epss-json` | `0 * * * *` | `0 * * * *` | 0.25 vCPU, 512 MiB | 3 | none | none |
| [FIRST EPSS daily score snapshots](/onprem/processors/epss-csv-backfill/)<br>`epss-csv-backfill` | `10 4 * * *` | `10 4 * * *` | 0.5 vCPU, 2 GiB | 60 | none | none |
| [Coalition Exploit Scoring System (ESS)](/onprem/processors/enrich-coalition-cess-json/)<br>`enrich-coalition-cess-json` | `*/30 * * * *` | `*/30 * * * *` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Vendor lifecycle pages (Virtuozzo, Scientific Linux)](/onprem/processors/eol-fetch-processor/)<br>`eol-fetch-processor` | `0 5 * * MON` | `0 5 * * MON` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [endoflife.date product lifecycles](/onprem/processors/eol-json-processor/)<br>`eol-json-processor` | `0 3 * * *` | `0 3 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Google Open Source Insights (deps.dev) package enrichment](/onprem/processors/enrich-googleosi-json/)<br>`enrich-googleosi-json` | `10 * * * *` | `10 * * * *` | 0.25 vCPU, 512 MiB | 45 | none | none |
| [Reference URL classification and exploit capture](/onprem/processors/enrich-references-fetch/)<br>`enrich-references-fetch` | `*/15 * * * *` | `*/15 * * * *` | 0.25 vCPU, 512 MiB | 45 | none | `/v2/exploits/{exploitUuid}/archive` |
| [GitHub repository metadata](/onprem/processors/github-enrichment-processor/)<br>`github-enrichment-processor` | `*/15 * * * *` | `*/15 * * * *` | 0.25 vCPU, 512 MiB | 14 | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` | none |
| [Active GitHub repository ranking](/onprem/processors/repo-rank-json-processor/)<br>`repo-rank-json-processor` | `0 2 * * *` | `0 2 * * *` | 0.25 vCPU, 512 MiB | 15 | none | none |
| [Docker Hardened Images VEX statements](/onprem/processors/enrich-docker-vex/)<br>`enrich-docker-vex` | `30 5 * * *` | `30 5 * * *` | 0.25 vCPU, 512 MiB | 20 | none | none |
| [AI provider model catalogue](/onprem/processors/ai-models-processor/)<br>`ai-models-processor` | `15 * * * *` | `15 */6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |
| [Exploit defence generation (AI)](/onprem/processors/aienrich-defence-processor/)<br>`aienrich-defence-processor` | `0 */6 * * *` | `0 */6 * * *` | 0.5 vCPU, 1 GiB | 90 | none | `/v2/virtual-patches/{uuid}/archive`, `/v2/countermeasures/{uuid}/archive` |
| [CRIT cloud-resource inference (AI)](/onprem/processors/crit-inference-processor/)<br>`crit-inference-processor` | `30 */6 * * *` | `30 */6 * * *` | 0.25 vCPU, 512 MiB | 30 | none | none |

## Derived and organisation data

| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |
|---|---|---|---|---|---|---|
| [Dashboard vulnerability facts](/onprem/processors/cve-dashboard-facts-processor/)<br>`cve-dashboard-facts-processor` | `5 * * * *` | `5 * * * *` | 0.5 vCPU, 1 GiB | 40 | none | none |
| [Database summary statistics](/onprem/processors/summary-processor/)<br>`summary-processor` | `0 10 * * *` | `0 10 * * *` | 0.25 vCPU, 2 GiB | 180 | none | none |
| [Organisation findings dashboard statistics](/onprem/processors/org-stats-processor/)<br>`org-stats-processor` | `*/15 * * * *` | `*/15 * * * *` | 0.5 vCPU, 1 GiB | 40 | none | none |
| [Organisation repository graph (analyze insights)](/onprem/processors/insights-org-graph-processor/)<br>`insights-org-graph-processor` | `0 * * * *` | `40 2 * * *` | 0.5 vCPU, 1 GiB | 20 | none | none |
| [Finding enrichment queue (AI)](/onprem/processors/finding-enrich-queue-processor/)<br>`finding-enrich-queue-processor` | `15 */4 * * *` | `15 */4 * * *` | 0.25 vCPU, 512 MiB | 25 | none | `/v2/exploits/{exploitUuid}/archive` |
