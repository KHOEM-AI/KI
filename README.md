# KHOEM-AI wiring status (KI / UI / API)

Snapshot of 2026-12-05 (evening), updated 2026-12-09. Built from files read in this work: KI `data/apis.json`, `data/ai-apps.json`, `src/gateway.mjs`, KI `ui/src/*` and `ui/vite.config.ts` (main `a549194`), `docs/SYSTEM_MAP.md`, KSV `khoem-now/src/server.ts`, `gateway/server.js`, `~/KSV/ai.sh` and `KHOEM_AI/ai.sh` (as pasted by the owner), and the output of `ai`, `git`, `curl`, `ps`, `tmux` and the API Center report pasted by the owner. Not a live probe. Re-check after changes.

## Decisions (stated by the owner)
- CIDC `templates-src/` (87 templates, 21 verified, 66 draft) are all kept (option 1, 2026-12-01). The AI backend tool `cidc-scaffold` calls `POST /api/cidc/scaffold`, so deleting them would break it.
- KI UI (:5179) adds credentials server-side for same-origin GET only (ai: x-api-key, iqai: Bearer, gw: x-gateway-token, cidc: Bearer from `~/.cidc_env`). KSV needs the owner's own login in the browser.

## Update 2026-12-07 to 2026-12-09
- **Termux was reinstalled on 2026-12-07 and `~/` was empty** (the backup tar made at 20:44 was 1.9 KB). Everything not on GitHub or in the phone's Downloads folder is gone: `.env` files and tokens (`~/KI/.env`, `~/.cidc_env`, IQ-AI, KSV, gateway), FerretDB data (`~/KHOEM-AI`), uncommitted work (MI-K-VISION-3D 17 files, `~/KEI/khoem-now` changes), `ai-tmux.sh`, the loose `kei-*` files, and the local `ai.sh` fix below. Secrets must be recreated by the owner (never pasted in chat). Packages reinstalled per the owner's output: nodejs 26.3.1, git 2.54.0, gh 2.95.0, tmux 3.6b, python 3.13.13, termux-api 0.59.1. Which repos were cloned again is only verified for AI (see next point).
- AI `main` `d683293..a1fe2fa` (2026-12-09, by another session, owner's output): removed the unused IQ-AI token reader (`iqaiToken`) from AI `vite.config.ts` (diff +0 -19). Owner's checks: `/iqai/health` cross-origin 401, same-origin 200; `/ki/v1/keys` cross-origin 401, same-origin 200. Checks in that run: esbuild syntax only (no build, no tests, no `git diff --check`); pushed straight to `main`.

## Update 2026-12-24
- KI on the phone (`~/KI`), from the owner's output: `git pull --ff-only` says already up to date, `git status --short` printed nothing, `npm run verify` gives `VALID_OK` and 129 tests passed, 0 failed. A cloud clone the same day showed `main` at `1a7d10f` with the same result (Node 22). Not checked: running services, UI type check or build, `/api/scan` with a real `ANTHROPIC_API_KEY`.

- `ai check` pasted by the owner 2026-12-24 20:17: ok=29, bad=6, warn=1 (failed: AI `/ki` x3, KSV `/ki`, KSV gateway :4000, KI `/v1/ksv` 502; KEI web 404).
- Read from code (AI `784f3f4`, CAI `1d6b817`): `AI/ai.sh` starts KHOEM_AI, CIDC and AI, but not KI or CAI. Patch so `AI/ai.sh` calls `CAI/ai.sh start` (CAI + KI): applied and tested on the phone 2026-12-24 20:38 (owner's output: all services started; KI healthz, CAI `/ki/api/scans`, AI `/ki/api/scans` all 200). Commit not yet confirmed. Stability over time and `stop` / `restart` not checked on the phone.
- Port clash found in code: CAI `start_geo` defaults to :5182, the same port as KEI web. Not fixed. Likely, not proven, cause of the KEI 404.

## Done (verified from owner's output)
- KI main: ANY routes in API Center are fetched only from an explicit read-only list (`ANY_GET`); registry `kei-web` (:5182) and `ki-ui` (:5179); `kei-editor` ai-app uses `kei-web`; SYSTEM_MAP rows for KEI web 5182 and KI UI 5179; sidebar uses `PROJECTS`; `backups/` ignored (`bd2b229`). Another session added CIDC token injection and 8 CIDC read-only routes (`ff14110`), param play button (`58b92ba`), MI-K and VTH project pages (`a549194`).
- SYSTEM_MAP copies in AI (`84e2151`) and IQ-AI (`dff1c08`) match KI. All three `main` branches were clean after the merges (2026-12-03).
- API Center report 2026-12-03: checked 125, OK 86, locked 39, warnings 0, failed 0. Slow AI routes answer 200 (`/api/code/findings` ~60 s).
- CIDC through the KI UI proxy (2026-12-05, with `~/.cidc_env` token): `health`, `file-formats`, `languages`, `modules`, `version`, `statistics`, `templates`, `template-sources` all answer 200 on `http://127.0.0.1:5179/p/cidc/api/cidc/<path>`. (Token file was lost on 2026-12-07; re-check after it is recreated.)
- KSV GET `/api/safety/emergency-stop` is read-only (`authenticate`, `requirePermission("org:read")`, only `EmergencyStop.find`). POST and release are separate and never fetched by API Center.

## Stability problem (open, evidence up to 2026-12-07)
- Symptom: with every service started by `ai`, services die; sometimes the Termux session ends with `[Process completed (signal 9)]`, and the tmux server itself was found dead (`no server running`, 2026-12-07 19:44). `~/ai-exit.log` has many `exit code 129` (SIGHUP) lines and, for several runs, no exit or trap line at all (consistent with a SIGKILL from outside).
- Timing (from `~/ai-heal.log` and owner's checks, 2026-12-07): in the run started 19:09 KI API and IQ-AI were dead by 19:13; in the run started 19:30 all 11 start groups were down by 19:34:57; groups restarted by `ai-heal.sh` at 19:35 died again about 3.5-4 minutes later (ki/kiui/eit ~19:38, ksv/mik/mikc/vth ~19:39, kei 19:40). Not all of these deaths were looked at individually.
- Earlier claim corrected: the 2026-12-05 "stage 4 (no kei) is stable" test only ran about 4 minutes (20:22-20:26), so it does not show stability. Stage 1 (fewer services) ran about 9 minutes without deaths.
- Device: Android 13 (SDK 33), MemTotal ~7.9 GB, MemAvailable 2.7-3.9 GB while running (memory looks fine). Process total near the documented 32 phantom-process limit ([agnostic-apollo docs](https://github.com/agnostic-apollo/Android-Docs/blob/master/en/docs/apps/processes/phantom-cached-and-empty-processes.md)) is a hypothesis, not measured.
- ADB option for Android 12L/13+ (owner decides; not tested): `adb shell "settings put global settings_enable_monitor_phantom_procs false"`; revert with `settings delete global settings_enable_monitor_phantom_procs`. On 2026-12-07 `adb` had no paired device (needs Wireless debugging pairing first).
- Bug read from `~/KSV/ai.sh`: `start_iqai` launched node with the relative path `src/server/server.mjs`, but `stop_iqai` only kills a process whose command line contains the full `$HOME/IQ-AI/src/server/server.mjs`. So `ai stop` / `restart` left IQ-AI running, the next start hit `EADDRINUSE` on 8799 and still printed a false tick (it only checks that 8799 answers). Confirmed on the phone: the process command line was `node --env-file=.env src/server/server.mjs`. One-line fix (full path in `start_iqai`, line 43) was applied locally on 2026-12-07 with `bash -n` and `git diff --check` clean, but was not committed before the reinstall; check that `main` of KSV has it.
- `start_ki` reuses any healthy instance on :5001 (it never restarts a working service), so an old KI API can hide that a new start did nothing.
- Design note (read from code): if the KHOEM_AI launcher exits with a code other than 137, `ai.sh` stops every service. `ai.sh` is not otherwise changed.
- `ai-heal.sh` (one file, starts only the services that are down, never stops anything, respects `AI_SKIP`; log `~/ai-heal.log` with a `snapshot` line holding tmux state, process count and MemAvailable): tested on the phone on 2026-12-07 (restarted mikc, vth, kei, eitweb, cai). It is not in git; the copy is in the phone's Downloads folder. It does not manage 8790, 8800, 5190, 8787, 5175 and the gateway 4000.

## Matrix
Legend: yes = present, no = missing, n/a = not meant to be there, ? = not verified.

| Module | KI registry (apis.json) | /gw alias | ai-apps (UI) | started by `ai` | in `ai check` | KI UI dashboard | KI UI API Center / project page |
|---|---|---|---|---|---|---|---|
| KI API :5001 | yes | n/a | n/a | yes | yes | yes | yes |
| KI UI :5179 | yes (ki-ui, no verified date) | n/a | n/a | yes | ? | n/a | n/a |
| AI backend :8787 | yes | yes (public routes only) | yes (khoem-ai-ui) | yes | yes | yes | yes |
| AI UI :5175 | yes | n/a | yes | yes | no | yes | n/a |
| IQ-AI :8799 | yes | yes | yes | yes | yes | yes | yes (10 read-only GET paths, all answer) |
| KSV API :3000 | yes | no (by design) | yes (ksv-ui) | yes | yes | yes | yes (needs login) |
| KSV gateway :4000 | yes | yes (GET /api only) | n/a | yes | yes | yes | via /p/gw |
| KHOEM_AI :8790 | yes | yes (lang) | n/a | yes | yes | yes | yes |
| EI-T :3100 | yes | yes | n/a | yes | yes | yes | yes |
| EI-T web :5178 | yes | n/a | yes | yes | yes | yes | n/a |
| CAI scan :5180, share :5181 | yes | no | yes | yes | yes | yes | yes (public routes only) |
| CIDC API :8800, UI :5190 | yes | yes | yes | yes | yes | yes | 8 read-only routes answer 200 with the proxy token |
| MI-K 3D :5176 | yes | n/a | yes | yes | yes (via /ki) | yes | project page (a549194) |
| VTH vault :5177 | yes | n/a | yes | yes | yes | yes | project page (a549194) |
| KEI web :5182 | yes (kei-web, verified 2026-12-01) | n/a | yes (kei-editor -> kei-web) | yes (KEI block in `~/KSV/ai.sh`) | ? | yes | no |
| phone torch :9300, bridge :9301 | yes | n/a (device control stays in KSV) | n/a | yes | port only | no | n/a (POST only) |
| MI-K creative :8788 | yes (disabled) | n/a | n/a | yes (`ai` output 2026-12-03) | no | no | health on MI-K page |
| FerretDB :27017 | n/a (not HTTP) | n/a | n/a | yes | via /v1/database | no | via KI /v1 |

## KEI facts (verified from the owner's output, 2026-12-01)
- Repo KHOEM-AI/KEI, branch `web-preview` (GitHub `main` has only README and khoem-now).
- Expo web via Metro on :5182, page title "kei-khmer-editor", log `~/kei-web.log`, started by `ai` with `--max-workers 2`.
- The loose `kei-*.js`, `kei-block.sh`, `kei-web.log` files were in HOME, not in `~/KEI` (lost in the 2026-12-07 reinstall).
- Master doc says KEI is the planned system-protection part; the code today is a Khmer keyboard and editor. Role discrepancy not resolved.
- `~/KEI` had uncommitted changes in `khoem-now` before the reinstall; they are gone.

## Open gaps
1. Stability (above): cause of the deaths not proven; ADB setting not tried; `ai-heal.sh` not in git.
2. After the reinstall: confirm which repos are cloned (KI is, see Update 2026-12-24), recreate `.env` files and tokens, reinstall `node_modules`, and decide how FerretDB is installed again (how it was installed is not documented here). Re-check that KSV `main` has the `start_iqai` full-path fix.
3. `ProjectPage.tsx` CIDC page still has an "Info" card for `/api/cidc`, which API Center dropped as a non-route. Not checked in the browser.
4. API Center has no project for KEI; MI-K and VTH have project pages only.
5. AI Vite proxies: `/iqai` now goes through the KI gateway only (per commit `a1fe2fa` and its test); `/l10n` and `/cidc` still call services directly (left on purpose, not re-checked after that commit).
6. Unverified: MI-K `/api/image-to-3d` forwarding to :8787; repos `khoem-now` and `MI-K-VISION-3D` are private and were not read; not all multi-line KSV `app.get(` handlers were read.
7. `state.json` was untracked in `~/ai-project` and `~/KEI` (writer unknown); gone with the reinstall, may come back.
8. Other sessions push to KI/AI main directly (e.g. `142eab2`, `883456e`, `a549194`, `a1fe2fa`) without a branch and sometimes with only a syntax check; not all of those changes were read by this session.
9. `backups/collect-routes.before-source-only.mjs` in KI was a local backup (ignored); gone with the reinstall.
