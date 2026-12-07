#!/usr/bin/env bash
# End-to-end sample: get a bearer token, then request an MSC summary.
# Usage: ./samples/sample-requests.sh [base_url]
set -euo pipefail
BASE_URL="${1:-http://localhost:3000}"
DIR="$(cd "$(dirname "$0")" && pwd)"

echo "1) Generating bearer token..."
TOKEN=$(curl -s -X POST "$BASE_URL/api/auth/token" \
  -H "Content-Type: application/json" \
  -d @"$DIR/token-request.json" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);if(!j.access_token){console.error(s);process.exit(1)}console.log(j.access_token)})')
echo "   Token: ${TOKEN:0:24}..."

echo "2) Requesting MSC summary..."
curl -s -X POST "$BASE_URL/api/msc/summary" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d @"$DIR/msc-summary-request.json"
echo
