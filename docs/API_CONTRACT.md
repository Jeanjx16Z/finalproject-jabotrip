# Kontrak API v1

## REST
| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/health` | `{status, llm_configured, exa_configured, index_ready}` |
| GET | `/api/stations?q=` | `[{id, name, mode, lines}]` |
| POST | `/api/routes` | Pencarian rute |

Request `/api/routes`:
```json
{"origin_id":"str","destination_id":"str","depart_at":"07:30","mode":"all|krl|mrt_lrt"}
```
Response:
```json
{"routes":[{"labels":["tercepat","termurah","transit_minimum"],"modes":["str"],
"depart_at":"07:30","arrive_at":"08:10","duration_min":40,"transfers":0,
"fare_idr":0,"is_estimate":true,
"steps":[{"from":"str","to":"str","mode":"str","line":"str","duration_min":0}]}]}
```
Angka di atas hanya placeholder.

Error: `{"error":{"code":"str","message":"str"}}`
Kode: `STATION_NOT_FOUND` (404), `NO_ROUTE` (404), `MODE_NOT_SUPPORTED` (422), `INPUT_INVALID` (422), `RATE_LIMITED` (429), `INTERNAL` (500).

## WebSocket `/ws/chat`
Client:
```json
{"type":"message","session_id":"uuid","content":"str (maks 1000)"}
```
Server:
```json
{"type":"status","stage":"thinking|searching|routing"}
{"type":"token","content":"str"}
{"type":"sources","sources":[{"title":"str","url":"str","snippet":"str","origin":"dokumen|web|graph"}]}
{"type":"done"}
{"type":"error","code":"LLM_NOT_CONFIGURED|RATE_LIMITED|INPUT_INVALID|INTERNAL","message":"str"}
```
Urutan: `status*`, `token*`, `sources?`, `done`. `error` mengakhiri giliran.
