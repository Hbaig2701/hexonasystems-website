#!/usr/bin/env python3
"""
scripts/cro/ga-pages.py: per-page report for hexonasystems.com from GA4.

Usage:  python3 -I scripts/cro/ga-pages.py [DAYS=28] [--end YYYY-MM-DD] [--prefix /blog]

Needs GA_SERVICE_ACCOUNT_JSON (read-only service account, Viewer on the GA4
property "Hexona Systems 2026", 562966844). No dependencies: signs the OAuth
JWT with openssl.

"Real visits" are GA engaged sessions (10s+, 2+ pages or a key event), counted
by landing page. Bots that slip past the site's tracking gate leave in 0
seconds, so they drop out here, past days included. Raw sessions are shown too.
Same-day numbers lag several hours: judge on yesterday and earlier.
"""
import base64, datetime as dt, json, os, subprocess, sys, tempfile, time, urllib.request, urllib.parse

PROPERTY = os.environ.get('HEXONA_GA_PROPERTY_ID', '562966844')
EVENTS = ['hx_booking_complete', 'hx_consult_click']
EXCLUDE_PREFIXES = ['/admincontrol']  # the Sanity studio is not the site
# Known test clicks to leave out (GA dateHour in the property time zone, page, country).
EXCLUDED_CLICKS = [
    # {'dateHour': '2026120415', 'pagePath': '/book', 'country': 'Canada', 'why': 'Hamza testing the calendar'},
]

def token():
    sa = json.loads(os.environ['GA_SERVICE_ACCOUNT_JSON'])
    b64 = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b'=').decode()
    now = int(time.time())
    unsigned = b64({'alg': 'RS256', 'typ': 'JWT'}) + '.' + b64({
        'iss': sa['client_email'], 'scope': 'https://www.googleapis.com/auth/analytics.readonly',
        'aud': 'https://oauth2.googleapis.com/token', 'iat': now, 'exp': now + 3600})
    with tempfile.NamedTemporaryFile('w', delete=False) as f:
        f.write(sa['private_key']); key = f.name
    try:
        sig = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', key], input=unsigned.encode(), capture_output=True, check=True).stdout
    finally:
        os.unlink(key)
    body = urllib.parse.urlencode({'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                                   'assertion': unsigned + '.' + base64.urlsafe_b64encode(sig).rstrip(b'=').decode()}).encode()
    return json.load(urllib.request.urlopen('https://oauth2.googleapis.com/token', body))['access_token']

TOKEN = None
def report(body):
    global TOKEN
    TOKEN = TOKEN or token()
    req = urllib.request.Request(f'https://analyticsdata.googleapis.com/v1beta/properties/{PROPERTY}:runReport',
                                 data=json.dumps(body).encode(),
                                 headers={'Authorization': f'Bearer {TOKEN}', 'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(req)).get('rows', [])

def f_begins(field, value): return {'filter': {'fieldName': field, 'stringFilter': {'matchType': 'BEGINS_WITH', 'value': value}}}
def f_exact(field, value): return {'filter': {'fieldName': field, 'stringFilter': {'matchType': 'EXACT', 'value': value}}}
def f_not(e): return {'notExpression': e}
def f_and(*e): return {'andGroup': {'expressions': list(e)}}

def window(days, end):
    e = dt.date.fromisoformat(end)
    s = e - dt.timedelta(days=days - 1)
    pe = s - dt.timedelta(days=1)
    ps = pe - dt.timedelta(days=days - 1)
    return (s.isoformat(), e.isoformat()), (ps.isoformat(), pe.isoformat())

def main():
    args = sys.argv[1:]
    days = int(next((a for a in args if a.isdigit()), 28))
    end = args[args.index('--end') + 1] if '--end' in args else (dt.date.today() - dt.timedelta(days=1)).isoformat()
    prefix = args[args.index('--prefix') + 1] if '--prefix' in args else '/'
    cur, prev = window(days, end)
    ranges = [{'startDate': cur[0], 'endDate': cur[1], 'name': 'cur'}, {'startDate': prev[0], 'endDate': prev[1], 'name': 'prev'}]

    landing = f_and(f_begins('landingPage', prefix), *[f_not(f_begins('landingPage', p)) for p in EXCLUDE_PREFIXES])
    visits = report({'dateRanges': ranges, 'dimensions': [{'name': 'landingPage'}],
                     'metrics': [{'name': 'engagedSessions'}, {'name': 'sessions'}], 'dimensionFilter': landing, 'limit': 1000})
    channels = report({'dateRanges': [ranges[0]], 'dimensions': [{'name': 'landingPage'}, {'name': 'sessionDefaultChannelGroup'}],
                       'metrics': [{'name': 'engagedSessions'}], 'dimensionFilter': landing, 'limit': 5000})
    ev_filter = f_and({'filter': {'fieldName': 'eventName', 'inListFilter': {'values': EVENTS}}},
                      *[f_not(f_and(f_exact('dateHour', x['dateHour']), f_exact('pagePath', x['pagePath']), f_exact('country', x['country']))) for x in EXCLUDED_CLICKS])
    events = report({'dateRanges': ranges, 'dimensions': [{'name': 'pagePath'}, {'name': 'eventName'}],
                     'metrics': [{'name': 'eventCount'}], 'dimensionFilter': ev_filter, 'limit': 1000})

    pages = {}
    def row(p): return pages.setdefault(p, {'real': 0, 'raw': 0, 'real_prev': 0, 'clicks': 0, 'clicks_prev': 0, 'book': 0, 'top': {}})
    for r in visits:
        p, rng = r['dimensionValues'][0]['value'], r['dimensionValues'][1]['value']
        m = [int(float(x['value'])) for x in r['metricValues']]
        if rng == 'cur': row(p)['real'] += m[0]; row(p)['raw'] += m[1]
        else: row(p)['real_prev'] += m[0]
    for r in channels:
        p, ch = r['dimensionValues'][0]['value'], r['dimensionValues'][1]['value']
        row(p)['top'][ch] = row(p)['top'].get(ch, 0) + int(r['metricValues'][0]['value'])
    for r in events:
        p, name, rng = (d['value'] for d in r['dimensionValues'])
        if not p.startswith(prefix) or any(p.startswith(x) for x in EXCLUDE_PREFIXES): continue
        n = int(r['metricValues'][0]['value'])
        if name == 'hx_consult_click': row(p)['clicks' if rng == 'cur' else 'clicks_prev'] += n
        elif rng == 'cur': row(p)['book'] += n

    print(f'hexonasystems.com, pages under {prefix}: {cur[0]} to {cur[1]} ({days} days) vs {prev[0]} to {prev[1]}')
    print(f"{'page':44} {'real':>5} {'prev':>5} {'raw':>5} {'cta':>4} {'prev':>4} {'/100':>5} {'book':>4}  top channel")
    tot = {'real': 0, 'real_prev': 0, 'raw': 0, 'clicks': 0, 'clicks_prev': 0, 'book': 0}
    for p, v in sorted(pages.items(), key=lambda kv: (-kv[1]['real'], -kv[1]['clicks'], kv[0])):
        if not (v['real'] or v['raw'] or v['clicks'] or v['real_prev']): continue
        for k in tot: tot[k] += v[k]
        per100 = f"{100 * v['clicks'] / v['real']:.1f}" if v['real'] else '-'
        top = max(v['top'], key=v['top'].get) if v['top'] else '-'
        print(f"{p[:44]:44} {v['real']:>5} {v['real_prev']:>5} {v['raw']:>5} {v['clicks']:>4} {v['clicks_prev']:>4} {per100:>5} {v['book']:>4}  {top}")
    per100 = f"{100 * tot['clicks'] / tot['real']:.1f}" if tot['real'] else '-'
    print(f"{'TOTAL':44} {tot['real']:>5} {tot['real_prev']:>5} {tot['raw']:>5} {tot['clicks']:>4} {tot['clicks_prev']:>4} {per100:>5} {tot['book']:>4}")
    print('real = engaged sessions by landing page; cta = consult clicks on the page; /100 = consult clicks per 100 real visits; book = calendar bookings.')

if __name__ == '__main__':
    main()
