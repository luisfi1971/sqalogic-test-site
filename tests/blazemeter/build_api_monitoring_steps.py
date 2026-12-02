"""Add the SV-API request steps (docs/sv/payment-test-cases.md) to a BlazeMeter
API Monitoring test, through the API Monitoring (Runscope) REST API.

Mirrors tests/blazemeter/sv-payment-api.yml. The MCP server can't set request
headers, so steps go through the REST API instead.

Usage:
    python build_api_monitoring_steps.py <bucket_key> <test_id>

Token (never commit it), read from, in order:
    BZM_API_TEST_TOKEN               the token itself
    BZM_API_TEST_TOKEN_FILE          a file with a line BZM_API_TEST_TOKEN=<token>
"""
import json
import os
import sys
import urllib.error
import urllib.request

SITE = "https://sqalogic-test-site-pu7t89o7v-luisfi1971s-projects.vercel.app/api/payments"
SV = "https://vs375362svc449154.mock.blazemeter.com/api/real/payments"
JSON_HEADERS = {"Content-Type": ["application/json"]}


def read_token():
    token = os.environ.get("BZM_API_TEST_TOKEN")
    if token:
        return token.strip()
    path = os.environ.get("BZM_API_TEST_TOKEN_FILE")
    if path and os.path.exists(path):
        for line in open(path, encoding="utf-8"):
            if line.startswith("BZM_API_TEST_TOKEN="):
                return line.split("=", 1)[1].strip().strip('"')
    sys.exit("Set BZM_API_TEST_TOKEN or BZM_API_TEST_TOKEN_FILE.")


def body(card):
    return json.dumps(
        {"amount": 320, "currency": "USD", "cardNumber": card, "cardholder": "Ana"},
        separators=(",", ":"),
    )


def check(source, comparison, value=None, prop=None):
    assertion = {"source": source, "comparison": comparison, "value": value}
    if prop:
        assertion["property"] = prop
    return assertion


STEPS = [
    ("SV-API-01 Approved", SITE, JSON_HEADERS, body("4111111111111111"), [
        check("response_status", "equal_number", 200),
        check("response_json", "equal", "approved", "status"),
        check("response_json", "not_empty", None, "transactionId"),
        check("response_json", "equal_number", 320, "amount"),
        check("response_json", "equal", "USD", "currency"),
        check("response_json", "equal", "1111", "last4"),
        check("response_headers", "equal", "virtual", "X-Payment-Upstream"),
    ]),
    ("SV-API-02 Declined", SITE, JSON_HEADERS, body("4000000000000002"), [
        check("response_status", "equal_number", 402),
        check("response_json", "equal", "declined", "status"),
        check("response_json", "equal", "card_declined", "reason"),
        check("response_json", "equal", "0002", "last4"),
    ]),
    ("SV-API-03 Gateway error", SITE, JSON_HEADERS, body("4000000000000000"), [
        check("response_status", "equal_number", 500),
        check("response_json", "equal", "error", "status"),
    ]),
    ("SV-API-04 Think time (>= 10 s)", SITE, JSON_HEADERS, body("4000000000000119"), [
        check("response_status", "equal_number", 200),
        check("response_json", "equal", "approved", "status"),
        check("response_time", "is_greater_than_or_equal", 10000),
    ]),
    ("SV-API-05a Static transactionId (1st call)", SITE, JSON_HEADERS, body("4111111111111111"), [
        check("response_json", "equal", "TX-1A2B3C4D", "transactionId"),
    ]),
    ("SV-API-05b Static transactionId (2nd call)", SITE, JSON_HEADERS, body("4111111111111111"), [
        check("response_json", "equal", "TX-1A2B3C4D", "transactionId"),
    ]),
    ("SV-API-06 Header matcher rejects wrong Content-Type", SV,
     {"Content-Type": ["text/plain"]}, body("4111111111111111"), [
        check("response_status", "equal_number", 404),
        check("response_text", "contains", "No match Found"),
    ]),
]


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    bucket, test_id = sys.argv[1], sys.argv[2]
    token = read_token()
    url = f"https://api.runscope.com/buckets/{bucket}/tests/{test_id}/steps"
    for note, step_url, headers, step_body, assertions in STEPS:
        payload = {
            "step_type": "request", "method": "POST", "url": step_url, "note": note,
            "headers": headers, "body": step_body, "assertions": assertions,
        }
        req = urllib.request.Request(
            url, data=json.dumps(payload).encode(), method="POST",
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        )
        try:
            urllib.request.urlopen(req).read()
            print("OK ", note)
        except urllib.error.HTTPError as err:
            sys.exit(f"ERR {note}: HTTP {err.code} {err.read()[:300]!r}")


if __name__ == "__main__":
    main()
