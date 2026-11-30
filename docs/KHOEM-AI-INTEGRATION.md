# KHOEM-AI — Integration Notes (2026-11-30)

សម្រាប់អភិវឌ្ឍន៍ថ្ងៃក្រោយ៖ អ្វីដែលបានធ្វើ ជោគជ័យ បរាជ័យ និងរបៀបភ្ជាប់។

## 1. ឯកសារណារត់អ្វី

- ~/KSV/ai.sh = ឯកសារបើកគ្រប់ផ្នែក (ពាក្យ `ai`) ជា launcher តែមួយ។
- ~/KI/ai.sh = គ្រាន់តែហៅ ~/KSV/ai.sh (មិនកែ)។
- start_ki = KI API :5001
- ផ្នែកផ្សេង: AI UI :5175, AI backend :8787, KHOEM_AI :8790, IQ-AI :8799,
  CIDC :8800 (UI :5190), EI-T :3100, KSV API :3000, KSV UI :5173, KSV gateway :4000,
  MI-K 3D :5176, VTH :5177, EI-T web :5178, KI UI :5179 (ថ្មី)

## 2. របៀបភ្ជាប់

- KI API (:5001) ត្រូវការ header `x-ki-token` គ្រប់ route លើកលែង GET /api/healthz។
  Token នៅ ~/KI/.env (KI_API_TOKEN) មិនចូល GitHub មិនចូល browser។
- KI UI (~/KI/ui, :5179): vite.config.ts អាន token ពី ../.env ហើយដាក់ក្នុង proxy ខាង server។
  /api និង /v1 -> KI :5001។ /p/<ឈ្មោះ>/... -> port ផ្សេង
  (ai 8787, iqai 8799, khoem 8790, cidc 8800, eit 3100, ksv 3000, gw 4000)។
  proxy ទាំងនោះមិនបញ្ចូល token ទេ លើកលែង KI។
- AI UI (~/ai-project/AI, :5175): vite proxy /ki -> KI :5001 (ដាក់ token ខាង server),
  /api -> AI backend :8787។
- ទំព័រ KI UI ប្រើ hash: #/ (Dashboard), #/api-center, #/registry, #/monitor។
- ai.sh: start_kiui ចាប់ផ្តើម KI UI បន្ទាប់ពី start_ki, stop_kiui នៅក្នុង stop_cai,
  បន្ទាត់ svc "KI UI" សម្រាប់ status។ log: ~/ki-ui.log។

## 3. ជោគជ័យ

- KI UI (React + Vite) build និង push (commit 8eb9633)។ API Online, /api/healthz /colors /scans /registry ឆ្លើយ 200។
- Proxy token ខាង server (Dashboard ពី "API Offline" ទៅ "API Online")។
- sidebar ភ្ជាប់ទំព័រ; ទំព័រ API Center, Registry, Monitor; ពណ៌ថ្ងៃ/យប់ប្រើ --bg --panel --text។
- scripts/collect-routes.mjs ស្កេនបាន 458 route (KSV 260, AI 131, CIDC 20, IQ-AI 24, KI 15, MI-K 5, EI-T 2, KHOEM_AI 1)។
- AI UI: ApiCenter.tsx ជំនួសដោយកំណែ KI (រក្សា props onClose និង <KiRegistry />), build OK, push (70f92d3)។
- AI UI: ប៊ូតុង "KI Dashboard" ក្នុងម៉ឺនុយ បើក KI UI :5179 (e23d292)។
- ai.sh (KSV): `ai` បើក KI UI :5179 ហើយ status បង្ហាញ ✔ (73eab7a6)។
- AI UI ហៅ KI តាម /ki/api/colors /scans /registry/apis បាន 200។

## 4. បរាជ័យ / មិនទាន់ពេញលេញ

- Route scan: VTH បាន 0, KHOEM_AI បាន 1 (route សរសេរដោយដៃ ឬ array)។
  ប្រើ GET /api/routes/all របស់ AI backend (171 route) ជាប្រភពពិត។
- Monitor: មិនទាន់មាន token សម្រាប់ CIDC, IQ-AI, KSV ដូច្នេះបង្ហាញ "ONLINE (token)" ឬ 401។
- /api/colors ឆ្លើយ palettes: [] (ទទេ)។ ការទាញពណ៌ពី API មិនបានធ្វើ (បងបោះបង់)។
- /api/colorlight/data ឆ្លើយ 404 (route ចុះបញ្ជី តែគ្មានទិន្នន័យ)។
- ការសាកផ្ទាល់ដោយគ្មាន token បាន 401/403 ច្រើន (81 ក្នុង 90 GET) ព្រោះគ្មាន token មិនមែន route ខូច។
- ការ revert (ពាក្យបញ្ជាលុបគម្រោង) ត្រូវបានចម្លងខុស (មាន `rm*`)។
  ស្ថានភាពពិត: revert មិនបានរត់ ការងារទាំងអស់នៅដដែល (មើលផ្នែក 8)។

## 5. ច្បាប់ធ្វើការ

- ធ្វើតែអ្វីដែលបងប្រាប់។ មិនបង្កើតឯកសារគំរូ ឬឯកសារដែលមិនបានសុំ។
- ពេលជំនួសឯកសារ ជំនួសតែឯកសារនោះ រក្សាប៊ូតុង ម៉ឺនុយ និង App.tsx របស់ AI។
- ពាក្យបញ្ជាសម្រាប់ Termux ដោយផ្ទាល់ មិនប្រើ nano កូដពេញមួយដុំ។
- backup មុនកែ, `bash -n ai.sh` មុនប្រើ, build មុន push។
- មិនលុបឯកសារដោយ `rm *`; ប្រើ git revert។
- មិន push ឯកសារមិនទាន់ commit របស់បង (state.json, story-to-scenes.mjs, vite.config.ts របស់ AI)។

## 6. ជំហានបន្ទាប់ (បើបងចង់)

1. token សម្រាប់ CIDC/IQ-AI/KSV ក្នុង proxy (ត្រូវដឹងឈ្មោះ header)។
2. route ពី VTH និង KHOEM_AI (មើល localization/src/api/server.ts)។
3. ឱ្យ KI UI អាន palette ពី /api/colors (បើបងចង់)។

## 7. ឯកសារណាភ្ជាប់ KI API (:5001) (បញ្ជាក់ 2026-11-30)

- AI UI: ai-project/AI/vite.config.ts (proxy /ki), src/components/KiRegistry.tsx, src/ai/kei.mjs (KEI health target)
- MI-K 3D: MI-K-VISION-3D/vite.config.mjs (proxy /ki + token)
- VTH: VTH/khoem-now/vite.config.ts (proxy /ki-api), src/App.tsx (ប្រើ /v1/files: list, upload, download, delete)
- KSV launcher: KSV/ai.sh (start_ki, check ជាមួយ token, ឆែក /v1 និង /gw)
- KI UI: KI/ui/vite.config.ts (proxy /api និង /v1 + token)
- មិនហៅ KI ផ្ទាល់: EI-T, IQ-AI, KHOEM_AI, CIDC។ KI ហៅពួកវាតាម /gw ដោយប្រើ CIDC_TOKEN, IQAI_TOKEN, KSV_GATEWAY_TOKEN ក្នុង ~/KI/.env

## 8. ស្ថានភាព revert

ការ revert មិនបានរត់។ KI/ui នៅមាន និង Build ជោគជ័យ។
