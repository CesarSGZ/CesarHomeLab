# ServerCesar agent and guardian

Two scheduled tasks on ServerCesar, both outbound-only (no open port):

| Task | Runs as | Job |
| --- | --- | --- |
| `ServerCesar Agent` | SYSTEM, at boot (+ revived every 5 min) | Keeps the Parsec and Tailscale services running, starts the guardian if it is missing, posts the PC + app health to `POST /api/agent/servercesar` every 120 s, and executes the only commands Mission Control can send: `reboot` (`shutdown /r /f /t 20`) and `shutdown` (full S5 shutdown after router preparation). |
| `ServerCesar Guardian` | SERVERCESAR, at logon, unelevated (+ revived every 5 min) | Keeps Claude, ChatGPT, Parsec and Tailscale open in the desktop session, relaunches them when they close or hang (Claude and ChatGPT are packaged apps, opened by their app ID, never by path), restarts Claude/ChatGPT at 05:00 when an update is staged, and writes their state to `state\apps.json`. |

The session-cache indicator reports the presence of each app's own session file (Claude
`config.json` token cache, `~/.codex/auth.json`, Parsec `user.bin`) and by
`tailscale status` (`BackendState = Running`). No credential is read out or sent.

A Wake-on-LAN packet can only power the PC on; restarting or shutting it down
needs this agent, and an order waits up to 15 minutes for it if it is silent. Wake-on-LAN recovery must be verified separately for S3, S4 and S5. S5 recovery passed on 18 October 2026 and the shutdown button is enabled. Agent 1.5.1 implements full S5 shutdown and additionally requires the administrator-managed `s5-wake-verified.txt` marker in its protected root. The marker was created after that test.

## Install / update

```powershell
# first install (as Administrator); the token file is deleted afterwards
.\install.ps1 -TokenFile C:\path\to\token.txt
# update scripts, keep the stored token
.\install.ps1
```

The token is the GitHub secret `SERVERCESAR_AGENT_TOKEN`, copied to Cloudflare
Pages by `.github/workflows/servercesar-secrets.yml`. On the PC it is stored
encrypted with machine-scoped DPAPI in `C:\ProgramData\ServerCesar\agent-token.enc`.

Logs: `C:\ProgramData\ServerCesar\logs\agent.log` and `state\guardian.log`.

## Power-state evidence

Earlier versions ran a router ARP preparation step before shutting down. The current router does not support it, so it was removed; remote power-on is handled by a smart plug with the BIOS set to power on after AC loss.

On 18 October, two S4 tests with a freshly restored permanent ARP entry returned about 63–64 seconds after hibernation, well before the seven-minute rescue timer. Windows recorded S4 but no wake-source identity. A repeat without restoring ARP returned only by the rescue timer. These results support the preparation step, but do not establish S5 recovery or recovery after the router restarts while the PC is off. A subsequent S5 test issued full shutdown at 11:31:55 (Europe/Madrid); external GitHub workflow 39115678527 sent packets from 11:33:38 and Windows recorded a cold boot (Kernel-Boot event 27, BootType 0) at 11:34:08, with no wake-timer recovery. Full shutdown is now enabled, retaining the recent-route and immediate-router-preparation checks. A router restart while the PC is off remains an unverified recovery scenario.

A received UDP packet while Windows is awake confirms delivery only. It does not prove wake support. Agent 1.5 reports the most recent Windows Power-Troubleshooter event as `lastResume` (time, S3/S4, network/timer/other/unknown). The dashboard distinguishes a timer wake from network wake and does not count a later boot alone as proof of WOL. A missing heartbeat means no response, not a confirmed shutdown. Cached authentication files likewise do not prove that the service still accepts the session.

For sleep/hibernate testing, register and verify a WakeToRun safety task 6–10 minutes ahead before requesting the delayed external packet. Record the sleep entry and Windows wake cause afterward. WakeToRun is not a recovery mechanism for S5: test full shutdown only with an independent recovery path or someone available at the PC. Keep private network targets and credentials outside this repository.

On the Gigabyte X470 AORUS Gaming 7 WIFI, the board manual lists Power > Wake on LAN and ErP. Check Wake on LAN = Enabled and ErP = Disabled in person if network wake still fails. AC BACK = Always On is an optional recovery setting when using a managed power outlet; it does not itself provide remote power control.

## Recovery regression — 20 October 2026
The user could not wake the PC after the production shutdown on 18 October and required a physical power-on. Shutdown is disabled again and the local S5 verification marker revoked. On return, the Intel Ethernet adapter reports no physical link (Wi-Fi is connected), and router maintenance rejects a changed SSH host key. These observations do not establish when the link or router identity changed. Do not re-enable shutdown based only on the earlier short test; validate the current wired path, router identity, and delayed recovery first.


20 October, subsequent recovery: the owner reported the cable had been moved to a router port disabled by the ISP. Ethernet subsequently returned with the expected DHCP address and 1 Gbps link; packet delivery from the external relay and immediate router preparation passed. The gateway retained its hardware address after the ISP intervention; its replacement SSH key was pinned. At the owner's request shutdown was re-enabled without another S5 test. Agent 1.5.2 now additionally refuses shutdown if the physical adapter matching the private WOL MAC has no live link; Wi-Fi connectivity alone is insufficient. The previous cold-boot test remains the S5 evidence; long-delay and router-restart recovery have not been re-tested.


## Smart plug (remote power-on)

A Shelly Plug S Gen3 feeds ServerCesar. `shelly-plug.js` runs on the plug: every minute it reports relay state and power draw to `/api/agent/servercesar-plug` and runs a queued `poweron` (a 10 s power cut; refused above 20 W). The plug is set to turn on after a power outage and has its LED and setup access point off. `install-shelly.ps1` (run elevated on ServerCesar) uploads the script and stores the plug token, an HMAC of the agent token, in the plug KVS.

Once per quarter of an hour the poll also carries the plug's energy counter (Wh), voltage and temperature: that is the consumption history (`servercesar_energy`). The counter never stops, so totals stay exact across outages; hours without readings are left blank in the panel. After two days one reading per hour is kept, and none after 32 days. Budget: the plug and the agent write about 2,500 D1 rows a day in all, of which the history is about 200; loading the history reads some 930 rows, on opening the panel and every 15 minutes while it is on screen (the free tier allows 5 million reads and 100,000 writes a day). The price per kWh is stored only in each browser; without one the panel uses an estimate (`PRICE` in `control/servercesar.js`). Hours from before the first reading can be added once with `POST /control/api/servercesar/shelly-cloud` `{history: [[ms, Wh, volts], …]}`; they come from the statistics page of the Shelly app, because Shelly Cloud refuses its authorisation key there.

Read the last poll result with `Script.Eval` (`JSON.stringify(last)`).

During LaLiga match blocks some Spanish ISPs (Movistar included) drop traffic to the Cloudflare IPs that serve `cesar-solla.pages.dev`; neither the agent nor the plug can reach the site until the block lifts.
