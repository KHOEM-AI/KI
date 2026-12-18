# Location beacon (Termux → KI)

ផ្ញើ GPS របស់ទូរស័ព្ទទៅ KI `/v1/location` រៀងរាល់ N នាទី **តែពេលបងបើក script នេះដោយខ្លួនឯង**។

## ត្រូវមានមុន (ម្ដងគត់)
    pkg install termux-api
ដំឡើងកម្មវិធី **Termux:API** (F-Droid ដូច Termux) ហើយអនុញ្ញាតទីតាំង (Location → "Allow all the time" បើចង់ឲ្យដំណើរការពេលអេក្រង់បិទ)។

## សាកល្បងម្ដង
    cd ~/KI
    node scripts/location-beacon.mjs --once

## រត់បន្តបន្ទាប់ (រៀងរាល់ 5 នាទី)
    termux-wake-lock
    node scripts/location-beacon.mjs --every 5 --id termux-phone
បិទដោយ Ctrl-C (និង `termux-wake-unlock`)។ KI server ត្រូវបើកដែរ។

## ជម្រើស
    --every N      នាទី (1..1440, លំនាំដើម 5)
    --id NAME      device id (a-z 0-9 _ -)
    --provider P   gps | network | passive (លំនាំដើម៖ gps បើអត់ទៅ network)
    --once         ផ្ញើម្ដងរួចឈប់
    --url URL      លំនាំដើម http://127.0.0.1:5001

Token អានពី ~/KI/.env (KI_API_TOKEN) ហើយមិនត្រូវបានបោះពុម្ពទេ។

## មើល / លុប
    set -a; . ./.env; set +a
    curl -s -H "x-ki-token: $KI_API_TOKEN" http://127.0.0.1:5001/v1/location/termux-phone/history?limit=5
    curl -s -X DELETE -H "x-ki-token: $KI_API_TOKEN" http://127.0.0.1:5001/v1/location/termux-phone

ចំណាំ៖ ការផ្ញើញឹកញាប់ + GPS ធ្វើឲ្យអស់ថ្មលឿន។ KI រក្សាអតិបរមា 500 ចំណុច/ឧបករណ៍។
