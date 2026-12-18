# /v1/location

Auth = ដូច route ផ្សេងៗរបស់ KI: header `x-ki-token: <KI_API_TOKEN>` (ក្នុង ~/KI/.env)។

## ដំឡើង
    cd ~/KI
    unzip -o ~/storage/downloads/KI-location2.zip
    node scripts/apply-location.mjs
    npm test 2>&1 | grep -E "pass|fail"

## ផ្ញើពី Termux
    termux-location -p gps | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s);console.log(JSON.stringify({deviceId:'phone1',lat:j.latitude,lng:j.longitude,accuracy:j.accuracy}))})" \
     | curl -s -X POST http://127.0.0.1:5001/v1/location -H "x-ki-token: $KI_API_TOKEN" -H "Content-Type: application/json" -d @-

## មើល
    curl -s -H "x-ki-token: $KI_API_TOKEN" http://127.0.0.1:5001/v1/location/phone1

## ពី cai-scan.html (HTTPS ឬ localhost)
    navigator.geolocation.getCurrentPosition(p => fetch(KI_URL + "/v1/location", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ki-token": TOKEN },
      body: JSON.stringify({ deviceId: "phone1", lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, ts: p.timestamp })
    }));

## Privacy
ទីតាំងរក្សាក្នុង store "locations" (អតិបរមា 500 ចំណុច/ឧបករណ៍)។ លុបបាន៖ `DELETE /v1/location/:deviceId`។
បន្ថែមការប្រមូលទីតាំងក្នុង docs/PRIVACY.md។
