#!/usr/bin/env python3
"""Read-only OPC UA inventory for the authorized Riverside PS-3 CTF lab.

Usage:
    python high_water_recon.py 10.13.N.10
    python high_water_recon.py 10.13.N.10 --username USER --password PASS

Does not change values or call methods.
"""
import argparse
import asyncio
import json
import sys
from collections import deque
from datetime import datetime, timezone

from asyncua import Client, ua

HINTS = ('flag', 'overflow', 'level', 'pump', 'manual', 'override',
         'auth', 'code', 'session', 'command', 'state', 'control',
         'setpoint', 'alarm', 'enable', 'interlock', 'token', 'pin')


def pretty_value(value):
    if value is None or isinstance(value, (str, bool, float, int)):
        return value
    if isinstance(value, bytes):
        return '<bytes: ' + value.hex()[:120] + '>'
    if isinstance(value, (list, tuple)):
        return [pretty_value(x) for x in value[:30]]
    return repr(value)[:220]


async def read_meta(node):
    item = {'nodeid': node.nodeid.to_string()}
    try:
        bn = await node.read_browse_name()
        item['name'] = bn.Name
    except Exception as e:
        item['name_error'] = type(e).__name__ + ': ' + str(e)[:150]
    try:
        nc = await node.read_node_class()
        item['class'] = nc.name
    except Exception as e:
        item['class_error'] = type(e).__name__ + ': ' + str(e)[:150]
    if item.get('class') == 'Variable':
        try:
            item['value'] = pretty_value(await node.read_value())
        except Exception as e:
            item['value_error'] = type(e).__name__ + ': ' + str(e)[:200]
        try:
            access = await node.read_attribute(ua.AttributeIds.UserAccessLevel)
            item['user_access_level'] = str(access.Value.Value)
        except Exception:
            pass
        try:
            item['variant_type'] = (await node.read_data_type_as_variant_type()).name
        except Exception:
            pass
    return item


async def main():
    ap = argparse.ArgumentParser(description='Read-only inventory of Riverside PS-3 OPC UA nodes')
    ap.add_argument('target', help='VPN target IP, e.g. 10.13.2.10')
    ap.add_argument('--username', help='OPC UA username, if known')
    ap.add_argument('--password', help='OPC UA password, if known')
    ap.add_argument('--depth', type=int, default=7, help='maximum depth (default: 7)')
    ap.add_argument('--limit', type=int, default=750, help='max number of nodes (default: 750)')
    ap.add_argument('--output', default='ps3_nodes.json', help='save inventory here')
    args = ap.parse_args()

    endpoint = f'opc.tcp://{args.target}:4840/riverside/'
    print('[+] Endpoint:', endpoint, flush=True)
    client = Client(url=endpoint, timeout=12)
    if args.username:
        client.set_user(args.username)
        client.set_password(args.password or '')
    results = []
    try:
        async with client:
            print('[+] Connected.', flush=True)
            try:
                print('[+] Namespace URIs:', await client.get_namespace_array(), flush=True)
            except Exception as e:
                print('[!] Namespace read failed:', e, flush=True)

            todo = deque([(client.nodes.objects, 0, 'Objects')])
            seen = set()
            while todo and len(results) < args.limit:
                node, depth, path = todo.popleft()
                nid = node.nodeid.to_string()
                if nid in seen:
                    continue
                seen.add(nid)
                item = await read_meta(node)
                item['path'] = path
                item['depth'] = depth
                results.append(item)
                label = item.get('name', '?')
                val = ' = ' + repr(item['value'])[:180] if 'value' in item else ''
                important = ' ***' if any(h in (label + ' ' + path).lower() for h in HINTS) else ''
                print('  '*min(depth, 10) + f"{nid} [{item.get('class','?')}] {label}{val}" + important, flush=True)
                if depth >= args.depth:
                    continue
                try:
                    children = await node.get_children()
                except Exception as e:
                    print('  '*min(depth, 10) + '  [!] children: ' + str(e)[:120], flush=True)
                    continue
                for child in children:
                    # Name will be resolved when processing this node.
                    todo.append((child, depth+1, path + '/' + label))
    except Exception as e:
        print('[!] OPC UA connection/error:', type(e).__name__, str(e), file=sys.stderr)
        if not results:
            return 1

    report = {'endpoint': endpoint,
              'created_utc': datetime.now(timezone.utc).isoformat(),
              'read_only': True,
              'nodes': results}
    with open(args.output, 'w') as f:
        json.dump(report, f, ensure_ascii=False, indent=2, default=str)
    print(f'\n[+] Saved {len(results)} nodes to {args.output}', flush=True)
    print('[+] Likely relevant:', flush=True)
    for it in results:
        if any(h in it.get('name', '').lower() for h in HINTS):
            print('    ', it['nodeid'], it.get('name'), 'value=', repr(it.get('value', '<unreadable>'))[:180])
    return 0

if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
