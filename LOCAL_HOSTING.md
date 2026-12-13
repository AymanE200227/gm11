# PC hosting

## Start and access

Run `./start-local.ps1` in PowerShell for local hosting, or
`./start-public.ps1` to start the local server if needed and open a public
HTTPS test tunnel. Processes run in the background, with logs under `output/`.
The scripts do not install automatic startup or change firewall/router settings.

- Local app: http://localhost:3111/
- APK: http://localhost:3111/downloads/game11.apk
- Public test address: printed by the public script and recorded in
  `output/tunnel-stderr.log`.

The public browser app automatically uses the PC-hosted API. In an existing
Android installation, choose the public HTTPS address in the app's server
settings; its default remains the original Workers server. Download the APK
through a browser. Local account data is separate from Cloudflare data;
no migration or admin-account changes were performed.

## Limits and security

This serves the entire APK directly from the PC, without uploading it as a
Workers static asset. Large files are streamed, not buffered in memory, and
HEAD/range requests support download size checks and resuming.

The machine must remain powered on, awake, online, and running both processes.
There are still CPU, memory, storage, upload-bandwidth and network constraints.
Existing API body-size, authentication and abuse protections are preserved.
An internet-accessible URL does not make these protections optional.

The tunnel exposes only the app's HTTP server, not the project directory or
SQLite files. Do not put secrets or database backups under `web/`.

Quick Tunnels are temporary testing infrastructure, with a changing hostname,
200 concurrent in-flight request limit, no SSE support, and no uptime guarantee:
https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
They do not use the Workers static-asset upload workflow.

For permanent hosting, configure a managed tunnel and a domain you own, plus
automatic startup, monitoring, and database backups. Alternatively, use the
existing Caddyfile with a reachable public IP/domain and HTTPS port forwarding.
An iPhone hotspot may not support inbound connections; the outbound tunnel
avoids requiring port forwarding for this test.

## Stop and restart

Use the process IDs reported by the scripts to stop only these processes:
`Stop-Process -Id <tunnel-pid>` and `Stop-Process -Id <server-pid>`.
Stopping the tunnel immediately removes public access.
Re-running `./start-public.ps1` after stopping it creates a new address.
Players may need to sign in again on the new address.

Persistent data is `data/game11.sqlite` and its SQLite WAL files. Stop the
server before copying the data directory for a consistent backup. Run only
one server process against that database. The existing Docker setup uses its
own named data volume; it does not automatically migrate this Windows data.

## Verified on 2026-10-20

- 57 application tests pass, including static-serving tests.
- Full 49,724,870-byte APK downloaded locally with matching SHA-256.
- Public HTTPS health, version, app page and APK range requests succeed.
- No physical phone or external mobile-network gameplay test was performed.
