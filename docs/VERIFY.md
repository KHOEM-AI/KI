# KHOEM-AI — របៀបបញ្ជាក់ repo នីមួយៗ (Verify)

ឯកសារនេះប្រាប់ថាត្រូវរត់អ្វីដើម្បីពិនិត្យ repo នីមួយៗ។ ចំនួន test ក្នុងតារាងគឺអ្វីដែលបានរត់ពិតនៅថ្ងៃទី 2026-12-05 (Node v26, Termux)។
ចំនួនអាចប្ដូរពេល test ថ្មីត្រូវបានបន្ថែម។ ចំណុចណាដែលមិនទាន់បានរត់ ត្រូវសរសេរថា "មិនទាន់បានរត់" មិនទាយ។

## តារាង

| Repo | ថត | ពាក្យបញ្ជា | បានឃើញ |
|---|---|---|---|
| KI | `~/KI` | `npm run verify` | validate OK · 109 ជាប់ |
| KI UI | `~/KI/ui` | `npm ci && npm run build` | build ជោគជ័យ · 0 vulnerabilities |
| IQ-AI | `~/IQ-AI` | `npm test` | 277 ជាប់ · 52 រំលង (native C++ មិនទាន់ build) |
| IQ-AI (native) | `~/IQ-AI` | `npm run test:native` | 108 ជាប់ · 0 រំលង (ត្រូវការ `cmake clang make`) |
| EI-T | `~/EI-T` | `npm test` | 91 ជាប់ |
| CAI | `~/CAI` | `npm test` | 15 ជាប់ |
| MI-K-VISION-3D | `~/MI-K-VISION-3D` | `npm test` | 273 ជាប់ |
| khoem-now | `~/khoem-now` | `npm test` | ✅ ឯកសារទិន្នន័យទាំងអស់ |
| KHOEM_AI | `~/KHOEM_AI/KHOEM_AI/localization` | `npm test` (ឬ `npm run verify`) | 75 ជាប់ |
| KSV | `~/KSV/khoem-now` · `~/KSV/gateway` | `npm run test:adapters` `test:catalog` `test:panel` `test:aggregates` · `npm test` (gateway) | khoem-now 27 ជាប់ (6+9+7+5) · gateway 25 ជាប់ |
| CIDC | `~/CIDC` | `npm test` (= `validate.js`) | OK · 87 templates · 3 warning (ធម្មតា) |
| AI | `~/ai-project/AI` | `npm run typecheck` · `npm test` | typecheck ស្អាត · 628 ជាប់ (86 ឯកសារ) · រត់លើកូដដែលមិនទាន់ commit 5 ឯកសារ |
| VTH | `~/VTH/khoem-now` | `npm run build` | build ជោគជ័យ · 32 modules (គ្មាន test) |
| KEI | `~/KEI/khoem-now` | `npm run typecheck` | ស្អាត (គ្មាន test) |

## ពិនិត្យស្ថានភាព git គ្រប់ repo ក្នុងពេលតែមួយ

```
for r in KI ai-project IQ-AI KSV KHOEM_AI KEI EI-T CAI VTH khoem-now CIDC MI-K-VISION-3D; do
  printf "%-16s %s | dirty=%s | ahead/behind=%s\n" "$r" \
    "$(git -C ~/$r branch --show-current)" \
    "$(git -C ~/$r status --short | wc -l)" \
    "$(git -C ~/$r rev-list --left-right --count @{u}...HEAD 2>/dev/null | tr '\t' '/')"
done
```

ត្រូវតែឃើញ `dirty=0` និង `ahead/behind=0/0`។ KEI នៅ branch `web-preview` ដោយចេតនា។

## ដំណើរការផ្លាស់ប្ដូរ (branch → PR → merge)

ឧទាហរណ៍ពិត៖ បន្ថែមឯកសារ `docs/VERIFY.md` ក្នុង KI។ ចម្លងរត់តាមលំដាប់បាន ហើយពេលធ្វើការផ្សេង សូមប្ដូរតែឈ្មោះ branch, ឈ្មោះឯកសារ និងសារ commit។

```
cd ~/KI
git switch -c docs/verify-guide
cp ~/storage/downloads/VERIFY.md docs/VERIFY.md
git status --short
git add docs/VERIFY.md
git commit -m "docs: add verify guide"
git push -u origin docs/verify-guide
gh pr create --fill --base main
gh pr merge --merge --delete-branch
git switch main && git pull origin main
```

ន័យនៃផ្នែកដែលត្រូវប្ដូរ៖

- **ឈ្មោះ branch** (`docs/verify-guide`): ឈ្មោះដែលអ្នកដាក់ខ្លួនឯង ប្រើអក្សរអង់គ្លេសតូច និង `-` មិនមានអក្សរខ្មែរ ឬចន្លោះ។ ចាប់ផ្ដើមដោយ `docs/`, `fix/`, `feat/` ឬ `chore/` តាមប្រភេទការងារ។
- **ឈ្មោះឯកសារ** (`docs/VERIFY.md`): ឯកសារដែលអ្នកទើបកែ ឬបន្ថែម។ `git status --short` បង្ហាញវា។
- **សារ commit** (`"docs: add verify guide"`): ពណ៌នាខ្លីៗអំពីអ្វីដែលបានធ្វើ។

ច្បាប់សុវត្ថិភាព៖

- ប្រើ `git add <ឈ្មោះឯកសារ>` មិនប្រើ `git add .` ឬ `git commit -a` ឡើយ។
- `git status --short` មុន commit ត្រូវបង្ហាញតែឯកសារដែលចង់ commit។
- កុំ commit `state.json`, `*.backup-*`, `.env` (ត្រូវបាន ignore ក្នុង repo ភាគច្រើនរួចហើយ)។
- បើ `cp` ថា "No such file" សូមពិនិត្យឈ្មោះក្នុង Downloads ដោយ `ls -lt ~/storage/downloads/ | grep -i verify` (Android អាចដាក់ `VERIFY (1).md`)។

## ចំណាំ

- IQ-AI: test 52 ត្រូវបានរំលងពេលគ្មាន native binary។ នេះមិនមែនកំហុសទេ ព្រោះមាន JavaScript fallback។
- VTH: `public/videos/` មានតែ symlink ទៅ Downloads/DCIM។ បើវីដេអូត្រូវបានលុប symlink ខូច ហើយ `vite build` រលំ (ENOENT)។ ដោះស្រាយ៖ `find public -xtype l -print` មើលបញ្ជី រួច `find public -xtype l -delete` (លុបតែ symlink ខូច មិនប៉ះវីដេអូពិត)។
- KHOEM_AI ជា monorepo៖ `package.json` នៅ `KHOEM_AI/localization/` មិនមែននៅ root ទេ។
- MI-K-VISION-3D (repo `KHOEM-AI/MI-K`) ប្រវត្តិចាស់ត្រូវបានរក្សាទុកក្នុង tag `archive/main-old`។
- កែ `MODULES.md` និង `VERIFY.md` នៅ KI មុន រួចចម្លងទៅ AI និង IQ-AI បើចាំបាច់។
