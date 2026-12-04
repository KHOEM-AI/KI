# KHOEM-AI — ផែនទីម៉ូឌុល (Module Map)

ព័ត៌មានក្នុងឯកសារនេះយកពី `docs/SYSTEM_MAP.md` និង `docs/KHOEM-AI-INTEGRATION.md` (ថ្ងៃទី 2026-11-23 និង 2026-11-30) ហើយពិនិត្យជាមួយ test របស់ KI។
គ្មាន secret, token ឬ IP LAN ក្នុង repo។ key ទាំងអស់ទុកក្នុង `.env` (មិន push)។

## តារាងម៉ូឌុល

| Repo / ម៉ូឌុល | តួនាទី | ច្រក (port) |
|---|---|---|
| **KI** | API កណ្តាល + registry ទិន្នន័យ | API `5001` |
| **KI UI** | Dashboard, API Center, Apps, ទំព័រ project (Vite, `KI/ui`) | `5179` |
| **AI** | UI ដែលអ្នកប្រើមើល និងចុច (មាន AI backend ផង) | UI `5175` · backend `8787` |
| **IQ-AI** | សំឡេង វីដេអូ រូបភាព | `8799` |
| **KSV** | បញ្ជាឧបករណ៍អេឡិចត្រូនិចទូទៅ (gateway · API · UI) | gateway `4000` · API `3000` · UI `5173` |
| **khoem-now** | ពណ៌ និងអំពូល (ទិន្នន័យកណ្តាល ជាឯកសារក្នុង `data/`) | គ្មានច្រក |
| **KHOEM_AI** | ភាសា និងកូដ | `8790` |
| **KEI** | Khmer Editor & Input (ក្តារចុចខ្មែរ + editor, React Native/Expo)។ តួនាទីគ្រោង៖ ការពារប្រព័ន្ធ | web `5182` |
| **EI-T** | គណិតវិទ្យាត្រឹមត្រូវ (+ EI-T web ម៉ាស៊ីនគិតលេខ) | API `3100` · web `5178` |
| **CAI** | ស្គេនរូបថត រាប់ចំនួន និងទីតាំង | scan `5180` · share `5181` |
| **MI-K-VISION-3D** (repo `KHOEM-AI/MI-K`) | ស្ទូឌីយោ 3D (+ MI-K creative រត់ដោយដៃ) | `5176` · creative `8788` |
| **VTH** | Vault វិញ្ញាបនបត្រ + ទំព័រ Storage តាម KI `/v1/files` | `5177` |
| **CIDC** (Central-Intelligence-Data-Core) | ទិន្នន័យកូដ/ភាសាកណ្តាល · ប្រព័ន្ធការពារឯកសារ | API `8800` · UI `5190` |
| **phone torch / bridge** | សេវាទូរស័ព្ទ | torch `9300` · bridge `9301` |
| **FerretDB** | មូលដ្ឋានទិន្នន័យ (ចាប់ផ្ដើមដោយ `ai`) | `27017` · debug `8088` |

ចំណាំឈ្មោះដូចគ្នា៖ `KSV/khoem-now` ជា KSV API ហើយ `KEI/khoem-now` ជា App KEI។ ទាំងពីរខុសពី repo `khoem-now` (ពណ៌ និងអំពូល)។

## របៀបភ្ជាប់

```
        ┌─ AI backend  (8787)
AI UI ──┼─ KHOEM_AI    (8790)
(5175)  ├─ IQ-AI       (8799)
        ├─ KSV         (4000)
        └─ /ki proxy ──► KI API (5001)
```

- KI ស្តាប់តែ `127.0.0.1`។ គ្រប់ route លើកលែង `GET /api/healthz` ត្រូវការ header `x-ki-token`។
- UI មិនដាក់ token ក្នុង browser ទេ។ Vite proxy (`/ki`) ដាក់ token ខាង server ឱ្យ។
- KI ហៅ AI, CIDC, KHOEM_AI, EI-T, IQ-AI, KSV តាម `/gw/<សេវា>/...` ដែលអនុញ្ញាតតែ route ក្នុងបញ្ជី (default-deny)។
- អ្នកដែលហៅ KI ផ្ទាល់៖ AI UI, MI-K-VISION-3D, VTH, KSV launcher, KI UI។ EI-T, IQ-AI, KHOEM_AI និង CIDC មិនហៅ KI ផ្ទាល់ទេ។
- KI មិនបញ្ជាឧបករណ៍ KSV ទេ៖ gateway អនុញ្ញាតតែ `GET /api` ហើយការបញ្ជាឧបករណ៍ឆ្លើយ 403។
- ទិន្នន័យ KI ទុកក្នុង `~/.ki/ki.db` (SQLite, មិនឡើង GitHub)។

## ចាប់ផ្ដើម

```
ai            # បើកទាំងអស់ (ដំណើរការ ~/KSV/ai.sh)
ai stop       # បិទទាំងអស់
ai status     # ស្ថានភាពសេវានីមួយៗ
npm run verify  # ពិនិត្យ KI មុន push
```

កុំរត់ `node src/server.mjs` ពេល `ai` កំពុងរត់ (port 5001 ជាប់៖ `EADDRINUSE`)។

## ច្បាប់ថែទាំ

1. បម្រុងទុកឯកសារមុនកែ (`cp file file.bak-...`)។
2. កុំដាក់ key ឬលេខសម្ងាត់ក្នុង GitHub ឬក្នុងទំព័រ UI។
3. Push តាមឈ្មោះឯកសារ (`git add <file>`) មិនប្រើ `git add .` ក្នុងថត Home។
4. ទំព័រថ្មីទាញទិន្នន័យពី KI មិនបង្កើតកន្លែងទុកទិន្នន័យដាច់ដោយឡែកទេ។
5. ឈ្មោះ និងឡូហ្គោ **KHOEM-AI** មិនត្រូវប្តូរ។

## ចំណុចមិនទាន់ពេញលេញ (ពី Integration Notes)

- Route scan៖ VTH បាន 0 និង KHOEM_AI បាន 1 route។
- Monitor មិនទាន់មាន token សម្រាប់ CIDC, IQ-AI, KSV។
- `/api/colors` ឆ្លើយ palette ទទេ ហើយ `POST /api/scan` ឆ្លើយ 501 (មិនទាន់កំណត់)។
