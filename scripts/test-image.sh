#!/usr/bin/env bash
# Cold restore with no route to an issuer, model provider or Telegram.
set -euo pipefail
image=${1:?Pass a local Tide image}
name="tide-proof-$(openssl rand -hex 6)"
cleanup() {
  docker rm -fv "$name-app" "$name-db" >/dev/null 2>&1 || true
  # A failed removal must not replace the exit code of the check that failed.
  docker network rm "$name" >/dev/null || true
}
docker network create --internal "$name" >/dev/null
trap cleanup EXIT
docker run -d --name "$name-db" --network "$name" --network-alias postgres \
  -e POSTGRES_HOST_AUTH_METHOD=trust \
  pgvector/pgvector:1.0.0-pg19-trixie@sha256:982950097fbc56a7e66f3e2a064d767c7421bd58cf879d9ea1e4be403e2bb837 >/dev/null
for i in {1..60}; do
  if docker exec "$name-db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  if ((i == 60)); then echo "PostgreSQL did not start" >&2; exit 1; fi
  sleep 1
done
sql() { docker exec -i "$name-db" psql -XqAt -v ON_ERROR_STOP=1 -U postgres "$@"; }
sql <<'SQL'
CREATE ROLE migrator LOGIN;
CREATE ROLE app LOGIN CONNECTION LIMIT 2;
CREATE DATABASE tide;
CREATE DATABASE restored;
\connect tide
GRANT CREATE ON SCHEMA public TO migrator;
ALTER DEFAULT PRIVILEGES FOR ROLE migrator GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app;
ALTER DEFAULT PRIVILEGES FOR ROLE migrator GRANT USAGE, SELECT ON SEQUENCES TO app;
SQL
for i in 1 2; do
  docker run --rm --network "$name" --read-only --cap-drop ALL --memory 512m \
    -e DATABASE_URL=postgresql://migrator@postgres/tide "$image" node dist/server/Migrate.js
done
test "$(sql tide -c 'SELECT count(*) FROM app_migrations')" = 1
test "$(sql tide -c "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename ~ '^(cluster_|effect_|workflow_)'")" = 0
sql tide -c 'SELECT count(*) FROM job_receipts, job_outbox, envoyos_restore' >/dev/null
sql tide <<'SQL'
REVOKE INSERT, UPDATE, DELETE ON app_migrations FROM app;
INSERT INTO file_writes VALUES ('restore-check', gen_random_uuid(), 'interrupted');
SQL
docker exec "$name-db" pg_dump -U postgres tide | sql restored >/dev/null
test "$(sql restored -c "SELECT fingerprint FROM file_writes WHERE key='restore-check'")" = interrupted
docker run -d --name "$name-app" --network "$name" --read-only --cap-drop ALL --memory 512m \
  --tmpfs /tmp:nosuid,nodev,noexec,size=64m -e ENVOYOS_PROBE_FILE=true -e DATABASE_POOL_MAX=2 \
  -e DATABASE_URL=postgresql://app@postgres/restored -e ENVOYOS_INSTALLATION="$(node -p 'crypto.randomUUID()')" \
  -e ENVOYOS_CREDENTIAL="$(openssl rand -hex 32)" -e ENVOYOS_ISSUER=https://api.example.test \
  -e ENVOYOS_ORIGIN=https://tide.example.test "$image" >/dev/null
docker exec -i "$name-app" node --input-type=module <<'JS' || { docker logs "$name-app"; exit 1; }
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {setTimeout as sleep} from "node:timers/promises"
import {request} from "node:http"
const base = "http://127.0.0.1:4100"
for(let i=0;i<60;i++){
 if(await fetch(base+"/health/live").then(r=>r.ok,()=>false))break
 await sleep(500)
}
const response=await fetch(base+"/health")
assert.equal(response.status,503)
const body=await response.json()
assert.deepEqual(body,{id:"tide",version:JSON.parse(readFileSync("package.json")).version,format:1,ready:false})
const status=JSON.parse(readFileSync("/tmp/envoyos-health"))
assert.equal(status.database,"ready")
assert.equal(status.issuer,"unavailable")
assert.equal(status.max,2)
for(const [path,status] of Object.entries({"/health/live":204,"/health":503,"/library":200,"/tide-icon.svg":200,"/auth/session":401,"/tide/accounts":401,"/images/media_01jd0w43k7ey5bkc3d4sygx3qx":401})){
 const result=await new Promise((resolve,reject)=>request(base+path,{headers:{host:"tide.example.test"}},r=>{r.resume();resolve(r.statusCode)}).on("error",reject).end())
 assert.equal(result,status,path)
 console.log(path,result)
}
JS
# Run the image's own HEALTHCHECK command, so a broken probe fails here and not on a host.
probe=()
while IFS= read -r arg; do probe+=("$arg"); done < <(docker inspect --format \
  '{{range slice .Config.Healthcheck.Test 1}}{{println .}}{{end}}' "$image")
docker exec "$name-app" "${probe[@]}"
