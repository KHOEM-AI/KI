# KHOEM-AI — ផែនទីម៉ូឌុល (Module Map)

ឯកសារនេះពន្យល់ថាម៉ូឌុលនីមួយៗធ្វើអ្វី។ គ្មាន secret, token ឬ IP LAN ក្នុង repo។ key ទាំងអស់ទុកក្នុង `.env` (មិន push)។

| ម៉ូឌុល | តួនាទី | Module / Role |
|---|---|---|
| **KI** | API ដែលបង្កើតខ្លួនឯង (port 5001) + registry JSON | Self-built API and central registry |
| **AI** | UI (ចំណុចប្រទាក់អ្នកប្រើ) | User interface |
| **IQ-AI** | សំឡេង វីដេអូ រូបភាព | Voice, video, images |
| **KSV / khoem-now** | បញ្ជាឧបករណ៍អេឡិចត្រូនិចទូទៅ | General device control |
| **khoem-now (colors)** | ពណ៌គ្រប់យ៉ាង | All colors |
| **KHOEM_AI** | ភាសា និងកូដ | Language and code |
| **KEI** | ការពារប្រព័ន្ធ + ក្ដារចុចខ្មែរ/អង់គ្លេស | System protection + Khmer/English keyboard |
| **EI-T** | គណិតវិទ្យា វិទ្យាសាស្ត្រ | Math and science |
| **CAI** | ស្កេនរូបថត រាប់ចំនួន និងរកទីតាំង | Photo scan: counting and location |
| **Central-Intelligence-Data-Core (CIDC)** | កូដភាសាកម្មវិធីទាំងអស់ (API :8800, Dashboard :5190) | Code for all programming languages |
| **MI-K-VISION-3D** | 3D ទាំងអស់ | All 3D |
| **VTH** | Keep the pain | Storage (see `docs/VTH-STORAGE-INTEGRATION.md`) |

## ទំនាក់ទំនង (How they connect)

```
AI (UI) ──► KI API :5001 ──► gateway ──► IQ-AI / KSV / CIDC ...
                │
                └─► data/*.json (registry: apis, devices, ai-apps ...)
```

- AI (UI) ហៅតែ KI ប៉ុណ្ណោះ។ KI ជាច្រកតែមួយ ហើយតម្រូវ `KI_API_TOKEN`។
- KI បញ្ជូនសំណើទៅសេវាផ្សេង (IQ-AI, KSV, CIDC) តាម gateway ដោយមាន allowlist នៃ route។
- កំណត់ត្រាឧបករណ៍ទុកក្នុងមូលដ្ឋានទិន្នន័យ KSV មិនដាក់លើ GitHub ទេ។

## ចាប់ផ្ដើម (Start)

```
PORT=5001 node src/server.mjs     # KI តែឯង
./ai.sh                           # KI + សេវាផ្សេងៗ
npm run verify                    # ពិនិត្យមុន push
```

## ច្បាប់ (Rules)

1. មិនដាក់ secret ឬ IP LAN ក្នុង git។
2. ដំណើរការ `npm run verify` មុនគ្រប់ការ push។
3. ឧបករណ៍ដែលមានហានិភ័យខ្ពស់ (ទ្វារ, ម៉ូទ័រ) ត្រូវមានការបញ្ជាក់មុនបញ្ជា។

> ចំណាំ៖ តារាងខាងលើផ្អែកលើការពណ៌នារបស់ម្ចាស់គម្រោង។ ម៉ូឌុលដែលមិនមានក្នុង zip នេះ (AI, IQ-AI, KEI, EI-T, CAI, MI-K-VISION-3D) សូមកែព័ត៌មានលម្អិតឱ្យត្រូវនឹង repo របស់វា។
