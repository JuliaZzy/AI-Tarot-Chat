#!/bin/sh
set -eu
umask 077
python /srv/deploy/validate_tunnel.py

socket=/tmp/tarot-tailscale.sock
keyfile=/tmp/tarot-tailscale-authkey
pids=""
cleanup() {
    trap - EXIT INT TERM
    rm -f "$keyfile"
    for pid in $pids; do kill "$pid" 2>/dev/null || true; done
    wait || true
}
trap cleanup EXIT
trap 'exit 143' TERM
trap 'exit 130' INT

# Listen before Tailscale finishes. Business routes stay on 503 until the
# database answers, which keeps the mini program inside its 15s call limit.
python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" &
api_pid=$!
pids="$api_pid"

# Userspace mode does not require privileged mode or /dev/net/tun.
tailscaled --tun=userspace-networking --state=/tmp/tarot-tailscale.state --socket="$socket" &
daemon_pid=$!
pids="$pids $daemon_pid"
attempt=0
while [ ! -S "$socket" ]; do
    kill -0 "$daemon_pid" || exit 1
    kill -0 "$api_pid" || exit 1
    attempt=$((attempt + 1))
    [ "$attempt" -lt 60 ] || { echo "Tailscale daemon startup timed out" >&2; exit 1; }
    sleep 1
done
printf '%s' "$TS_AUTHKEY" > "$keyfile"
unset TS_AUTHKEY
attempt=0
while ! tailscale --socket="$socket" up --auth-key="file:$keyfile" \
    --hostname="${TS_HOSTNAME:-tarot-cloud}" --accept-dns=false --accept-routes=false \
    --advertise-tags=tag:tarot-cloud --timeout=90s
do
    kill -0 "$daemon_pid" || exit 1
    kill -0 "$api_pid" || exit 1
    attempt=$((attempt + 1))
    [ "$attempt" -lt 4 ] || { echo "Tailscale login failed" >&2; exit 1; }
    sleep 3
done
rm -f "$keyfile"

# nc dials through tailscaled's userspace network; database drivers remain unchanged.
socat TCP4-LISTEN:15432,bind=127.0.0.1,reuseaddr,fork \
    "EXEC:/usr/local/bin/tailscale --socket=$socket nc $HOME_TS_IP 5432" &
pg_pid=$!
socat TCP4-LISTEN:16379,bind=127.0.0.1,reuseaddr,fork \
    "EXEC:/usr/local/bin/tailscale --socket=$socket nc $HOME_TS_IP 6379" &
redis_pid=$!
pids="$pids $pg_pid $redis_pid"

# Log reachability without holding the HTTP port closed.
(
    attempt=0
    while [ "$attempt" -lt 40 ]; do
        if python /srv/deploy/check_databases.py; then
            exit 0
        fi
        attempt=$((attempt + 1))
        sleep 3
    done
    echo "Home databases are unreachable" >&2
) &

while kill -0 "$api_pid" 2>/dev/null; do
    for pid in "$daemon_pid" "$pg_pid" "$redis_pid"; do
        kill -0 "$pid" 2>/dev/null || { echo "Tunnel process stopped" >&2; exit 1; }
    done
    sleep 2
done
wait "$api_pid"
