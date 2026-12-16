"""Validate configuration without printing credentials or opening connections."""
import ipaddress
import os
from urllib.parse import urlsplit


def validate(env):
    address = ipaddress.ip_address(env.get("HOME_TS_IP", ""))
    if address not in ipaddress.ip_network("100.64.0.0/10"):
        raise ValueError("HOME_TS_IP must be the home connector's Tailscale IPv4 address")
    if not env.get("TS_AUTHKEY", "").startswith("tskey-auth-"):
        raise ValueError("TS_AUTHKEY must be a Tailscale auth key")
    for name, port, schemes in (
        ("DATABASE_URL", 15432, {"postgresql+asyncpg"}),
        ("REDIS_URL", 16379, {"redis"}),
    ):
        url = urlsplit(env.get(name, ""))
        if url.scheme not in schemes or url.hostname != "127.0.0.1" or url.port != port:
            raise ValueError(f"{name} must use its loopback tunnel port {port}")
    if not 1 <= int(env.get("PORT", "8000")) <= 65535:
        raise ValueError("PORT must be between 1 and 65535")


if __name__ == "__main__":
    try:
        validate(os.environ)
    except (ValueError, TypeError) as exc:
        # Parsing errors can contain input text, so never print the exception.
        raise SystemExit("Invalid tunnel configuration. Check HOME_TS_IP, TS_AUTHKEY, DATABASE_URL, REDIS_URL and PORT.") from None
