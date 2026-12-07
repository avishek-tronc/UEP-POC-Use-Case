# UEP POC: MSC Summary API

A Node.js (Express) API for the UEP POC use case. It has two endpoints:

1. **API-1: Generate Bearer Token.** Exchange a username and password for a JWT bearer token.
2. **API-2: Generate MSC Summary.** Protected by the bearer token. Accepts a manuscript (MSC) payload, sends it to an AI model (Claude, via the Anthropic SDK) and returns the summary.

## Requirements

- Node.js 18 or later
- An Anthropic API key (for API-2)

## Setup

```bash
npm install
cp .env.example .env      # then set ANTHROPIC_API_KEY (and JWT_SECRET)
npm start                 # http://localhost:3000
```

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `ANTHROPIC_API_KEY` | (none) | **Required for API-2.** Anthropic API key |
| `AI_PROVIDER` | `anthropic` | AI provider used for summaries |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Claude model ID |
| `ANTHROPIC_EFFORT` | `medium` | Effort level (`low`, `medium`, `high`, `xhigh`, `max`) |
| `ANTHROPIC_MAX_TOKENS` | `4000` | Max output tokens for a summary |
| `API_USERNAME` / `API_PASSWORD` | `Admin` / `Admin` | Credentials accepted by API-1 |
| `JWT_SECRET` | random at startup | Secret used to sign tokens. Set it so tokens survive restarts |
| `TOKEN_EXPIRES_IN` | `1h` | Token lifetime (e.g. `30m`, `2h`) |

## API-1: Generate Bearer Token

`POST /api/auth/token`

Request:

```json
{ "username": "Admin", "password": "Admin" }
```

Response `200`:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "Ret_Code": 0,
  "Ret_Error": ""
}
```

Wrong credentials return `401` with `Ret_Code: 1001`.

## API-2: Generate MSC Summary

`POST /api/msc/summary`, header `Authorization: Bearer <access_token>`

Request (`MSC_ID`, `MSC_Title` and `MSC_Content` are required; the rest are optional):

```json
{
  "MSC_ID": "11011",
  "MSC_Title": "Electron-Deficient β-Diketone Ligand Enabled Ni-Catalyzed Remote Dicarbofunctionalization of Alkene",
  "Author": "Shuo Song, Dao-Ming, Wang, Jin-Ping Wang, Yichen Wu, Peng Wang",
  "Journal_Code": "jacsat",
  "Submission_Date": "12/07/2026",
  "MSC_Content": "Electron-Deficient β-Diketone Ligand Enabled ..."
}
```

Response `200`:

```json
{
  "MSC_Summary": "This manuscript reports ...",
  "Ret_Code": 0,
  "Ret_Error": ""
}
```

On failure, `MSC_Summary` is empty, `Ret_Code` is nonzero and `Ret_Error` explains why.

## Ret_Code values

| Ret_Code | HTTP | Meaning |
|---|---|---|
| `0` | 200 | Success |
| `1001` | 401 | Invalid username or password |
| `1002` | 401 | Missing bearer token |
| `1003` | 401 | Invalid bearer token |
| `1004` | 401 | Bearer token expired |
| `2001` | 400 / 413 | Invalid request payload (missing fields, bad JSON, too large) |
| `3001` | 500 | AI service not configured (API key missing or rejected) |
| `3002` | 502 | AI service error |
| `3003` | 503 | AI service rate limited |
| `3004` | 422 | AI model declined the request |
| `3005` | 502 | AI model returned an empty summary |
| `4004` | 404 | Route not found |
| `9999` | 500 | Unexpected internal error |

## Sample requests

- [`samples/sample-requests.sh`](samples/sample-requests.sh): runs both calls end to end with curl.
  ```bash
  ./samples/sample-requests.sh http://localhost:3000
  ```
- [`samples/requests.http`](samples/requests.http): for the VS Code REST Client or JetBrains HTTP client.
- [`samples/msc-summary-request.json`](samples/msc-summary-request.json): the sample payload.

Or by hand:

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/token \
  -H "Content-Type: application/json" \
  -d '{"username":"Admin","password":"Admin"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).access_token')

curl -s -X POST http://localhost:3000/api/msc/summary \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d @samples/msc-summary-request.json
```

## Tests

```bash
npm test
```

The tests cover token issue, auth failures, payload validation and the response shape. The AI call is mocked, so no API key is needed.

## Project layout

```
src/
  server.js              entry point
  app.js                 Express app and error handling
  config.js              environment-driven settings
  retCodes.js            Ret_Code values
  routes/auth.js         API-1
  routes/msc.js          API-2
  middleware/requireBearer.js
  services/summarizer.js Claude summary call (Anthropic SDK)
samples/                 sample requests
test/                    node:test tests
```

## Notes for the POC

- `Admin/Admin` is a POC credential. Change `API_USERNAME`, `API_PASSWORD` and `JWT_SECRET` before exposing this anywhere.
- Summaries use Claude with server-side refusal fallbacks turned on: if the model declines, the API retries on a fallback model in the same call. To switch provider later, add a branch in `src/services/summarizer.js` and set `AI_PROVIDER`.
