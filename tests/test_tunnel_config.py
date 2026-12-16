import json
from pathlib import Path

import pytest

from deploy.validate_tunnel import validate


def config():
    return {
        'HOME_TS_IP': '100.90.80.70',
        'TS_AUTHKEY': 'tskey-auth-test-only',
        'DATABASE_URL': 'postgresql+asyncpg://tarot:secret@127.0.0.1:15432/tarot',
        'REDIS_URL': 'redis://127.0.0.1:16379/0',
        'PORT': '8000',
    }


def test_accepts_private_tunnel_configuration():
    validate(config())


@pytest.mark.parametrize('host', ['192.168.3.29', '8.8.8.8', '127.0.0.1', '100.64.0.1; touch /tmp/x', '::1'])
def test_rejects_non_tailnet_hosts_and_command_injection(host):
    env = config()
    env['HOME_TS_IP'] = host
    with pytest.raises(ValueError):
        validate(env)


@pytest.mark.parametrize('name,value', [
    ('DATABASE_URL', 'postgresql+asyncpg://u:p@0.0.0.0:15432/db'),
    ('REDIS_URL', 'redis://public.example:6379'),
    ('PORT', '0'),
    ('PORT', '65536'),
    ('TS_AUTHKEY', ''),
])
def test_rejects_bypass_of_loopback_forwarders(name, value):
    env = config()
    env[name] = value
    with pytest.raises(ValueError):
        validate(env)


def test_acl_allows_only_cloud_to_database_ports():
    path = Path(__file__).resolve().parents[1] / 'deploy/tailscale/policy.example.json'
    policy = json.loads(path.read_text())
    assert policy['grants'] == [{
        'src': ['tag:tarot-cloud'],
        'dst': ['tag:tarot-db'],
        'ip': ['tcp:5432', 'tcp:6379'],
    }]
    assert 'acls' not in policy
