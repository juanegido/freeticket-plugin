#!/usr/bin/env bash
# Repro: the `city` filter on FreeTicket's public B2C catalogue returns 0 results
# for every value, including the exact strings the API itself emits.
#
#   GET https://appfreeticket.com/api/public/events?city=<any>  ->  {"data":[]}
#
# Read-only. Creates nothing, sends no personal data. Needs curl + jq.
#
# Verified 2026-07-29 against Public API 0.3.0.

set -euo pipefail
BASE="https://appfreeticket.com/api/public"

count() { curl -sS -G "$BASE/events" "$@" | jq '.data | length'; }

echo "1. Baseline — no filter. What cities does the API report?"
curl -sS "$BASE/events?pageSize=50" \
  | jq -r '.data | group_by(.city) | map({city: .[0].city, n: length})
           | sort_by(-.n) | .[] | "   \(.n)\t\(.city)"'
echo

echo "2. Filter by those same city strings:"
for c in "Bogotá" "Bogota" "bogota" "bogotá" "BOGOTÁ" "Cúcuta" "Cucuta" "Pasto" "Mosquera"; do
  printf "   city=%-10s -> %s results\n" "$c" "$(count --data-urlencode "city=$c")"
done
echo

echo "3. Control — every OTHER filter on the same endpoint works:"
printf "   q=terapia                  -> %s results\n" "$(count --data-urlencode 'q=terapia')"
printf "   q=gordo                    -> %s results\n" "$(count --data-urlencode 'q=gordo')"
printf "   from=2026-08-01T00:00:00Z  -> %s results\n" "$(count --data-urlencode 'from=2026-08-01T00:00:00Z')"
printf "   to=2026-08-05T00:00:00Z    -> %s results\n" "$(count --data-urlencode 'to=2026-08-05T00:00:00Z')"
printf "   sort=price_desc&pageSize=3 -> %s results\n" "$(count --data-urlencode 'sort=price_desc' --data-urlencode 'pageSize=3')"
printf "   page=2&pageSize=3          -> %s results\n" "$(count --data-urlencode 'page=2' --data-urlencode 'pageSize=3')"
echo

echo "4. Not a null-venue problem — gordo-y-feo-mosquera has the venue fully linked:"
curl -sS "$BASE/events/gordo-y-feo-mosquera" \
  | jq '{summaryCity: .data.city,
         dateCity: .data.dates[0].city,
         venueName: .data.dates[0].venueName}'
printf "   …and city=Mosquera still -> %s results\n" "$(count --data-urlencode 'city=Mosquera')"
echo

echo "5. It reaches agents through the SHIPPED MCP tool, anonymously, in production."
echo "   POST https://mcp.appfreeticket.com/mcp/public  ->  public_events_list"
MCP="https://mcp.appfreeticket.com/mcp/public"
mcp_call() {
  curl -sS --max-time 30 -X POST "$MCP" \
    -H 'Content-Type: application/json' \
    -H 'Accept: application/json, text/event-stream' \
    -d "$1" | jq -r '.result.content[0].text' | jq '.data | length'
}
printf "   public_events_list(city=\"Bogotá\") -> %s events\n" \
  "$(mcp_call '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"public_events_list","arguments":{"city":"Bogotá"}}}')"
printf "   public_events_list(pageSize=50)    -> %s events\n" \
  "$(mcp_call '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"public_events_list","arguments":{"pageSize":"50"}}}')"
echo
echo "   The MCP client is NOT at fault: src/tools/public.ts passes city straight"
echo "   through as an optional string (z.string().optional()). The fault is"
echo "   server-side in free-admin's /api/public/events handler."
echo

echo "Conclusion: 'city' is the only broken filter on GET /events. It fails on"
echo "byte-identical strings the API returns, with the venue joined and populated,"
echo "and it is live in the production MCP tool that any claude.ai user can call"
echo "without credentials."
echo "Impact: a buyer agent asking 'what's on in Bogotá' gets an empty catalogue."
