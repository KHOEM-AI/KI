# KI

Central registry of APIs, devices and AI apps. Other pages read these JSON files; nothing here is executable.

## Use from other pages
Start at `data/index.json` (lists every file), for example:
`https://raw.githubusercontent.com/KHOEM-AI/KI/main/data/index.json`

On the phone that runs the services, the KI API (port 5001) serves the same files read-only: `GET /api/registry` (the index) and `GET /api/registry/<name>` (for example `/api/registry/apis`). Only files listed in `data/index.json` are served; `local/` never is. The list of names is read when the server starts, so restart KI after adding a new file to the index.

## Files in `data/`
- `apis.json` services (base_url, auth type, name of the env key, last verified date)
- `endpoints.json` route groups per service
- `devices.json` pointer only: device records live in the KSV database (GET /api/devices, login required), never in GitHub
- `ai-apps.json` AI apps and the API each one uses
- `device-types.json` catalog of device kinds (rice cooker, door, motor...) with risk level
- `categories.json`, `protocols.json`, `locations.json`, `statuses.json` shared vocabularies
- `languages.json`, `i18n-km.json`, `i18n-en.json` KI texts (keys start with `ki.`; the language registry itself belongs to KHOEM_AI)

## Rules
- No secrets and no LAN IP addresses in this repo. Keys live in `.env`; device IPs live in `local/` (ignored by git). `.env.example` lists only the key names.
- Addresses like 127.0.0.1 only work on the phone that runs the services.
- Only entries with a `verified` date were checked against a running service; the rest come from READMEs and are not verified.

## API layout
`/v1` is the versioned API for apps (module aliases, files, data, developer keys, usage, system); see `docs/API.md` and `docs/ARCHITECTURE.md` (Khmer).

## Check before every push
`npm run validate` (or `node scripts/validate.mjs`)
Add devices from the terminal: `node scripts/add-devices.mjs` (one line each: name, category, protocol, address).

## CIDC (Central Intelligence Data Core)
`./ai.sh` ហៅ launcher របស់ KHOEM_AI ដែលចាប់ផ្ដើម CIDC ផងដែរ៖ API :8800 និង Dashboard :5190។
Token ទុកក្នុង `~/.cidc_env` (មិន push)។ Repo៖ https://github.com/KHOEM-AI/Central-Intelligence-Data-Core

## Start
`ai` (from `~/KSV/ai.sh`) starts the KI API on :5001 together with the other services; `./ai.sh` here forwards to it. KI alone: `PORT=5001 node src/server.mjs`. Tests: `npm test` (starts a temporary server on :5901 with a temporary HOME).

## ផែនទីម៉ូឌុល (Module map)
ម៉ូឌុលទាំងអស់របស់ KHOEM-AI (KI, AI, IQ-AI, KSV, KEI, CAI ...) សូមមើល `docs/MODULES.md`។

## របៀបពិនិត្យ (Verify)
របៀបពិនិត្យ repo នីមួយៗ និងចំនួន test ដែលបានរត់ សូមមើល `docs/VERIFY.md`។
