"""Live API checks against the web entry point (or PHP directly). Stdlib only.

Usage: python e2e/api_check.py [BASE_URL]   (default http://127.0.0.1:8081)
Exits non-zero on the first failed assertion. Uses synthetic data only.
"""
import http.cookiejar
import json
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

BASE = (sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else "http://127.0.0.1:8081").rstrip("/")
ROOT = Path(__file__).resolve().parent.parent
PAYLOAD = json.loads((ROOT / "ml-service" / "test_payload.json").read_text())
BORDERLINE = json.loads((ROOT / "docs" / "evidence" / "b4_borderline_patient.json").read_text())["payload"]


class Client:
    def __init__(self):
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(f"{BASE}/api{path}", data=data, method=method)
        if method != "GET":
            req.add_header("Content-Type", "application/json")
            req.add_header("X-Requested-With", "Screener")
        try:
            with self.opener.open(req, timeout=60) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}")


def check(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        sys.exit(1)


def ml_down():
    """Run with the ML container stopped: predictions fail and nothing is saved."""
    c = Client()
    email = f"d{uuid.uuid4().hex[:8]}@example.org"
    check(c.call("POST", "/register", {"name": "D", "email": email, "password": "synthetic-pass-1"})[0] == 200, "register user")
    before = len(c.call("GET", "/screenings")[1])
    check(c.call("POST", "/predict", PAYLOAD)[0] in (502, 503), "prediction fails cleanly when ML is unavailable")
    check(len(c.call("GET", "/screenings")[1]) == before, "unavailable ML saves no record")
    print("ML-DOWN CHECKS PASSED")


def main():
    if "--ml-down" in sys.argv:
        return ml_down()
    a, b = Client(), Client()
    suffix = uuid.uuid4().hex[:8]
    email_a, email_b, pw = f"a{suffix}@example.org", f"b{suffix}@example.org", "synthetic-pass-1"

    pre = urllib.request.Request(f"{BASE}/api/login", method="OPTIONS", headers={
        "Origin": "http://localhost:4200", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,x-requested-with"})
    with urllib.request.urlopen(pre, timeout=30) as r:
        check(r.status == 204 and r.headers.get("Access-Control-Allow-Origin") == "http://localhost:4200"
              and r.headers.get("Access-Control-Allow-Credentials") == "true", "CORS preflight allowed for the configured origin")
    bad = urllib.request.Request(f"{BASE}/api/login", method="OPTIONS", headers={
        "Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    try:
        urllib.request.urlopen(bad, timeout=30)
        check(False, "CORS preflight refused for an unlisted origin")
    except urllib.error.HTTPError as e:
        check(e.code == 403 and e.headers.get("Access-Control-Allow-Origin") is None, "CORS preflight refused for an unlisted origin")

    s, h = a.call("GET", "/health")
    check(s == 200 and h.get("status") == "ok", "health reports model ok")
    check(a.call("GET", "/screenings")[0] == 401, "history requires sign-in")
    check(a.call("POST", "/predict", PAYLOAD)[0] == 401, "prediction requires sign-in")
    check(a.call("POST", "/register", {"name": "A", "email": email_a, "password": pw})[0] == 200, "register user A")
    check(a.call("POST", "/register", {"name": "A", "email": email_a, "password": pw})[0] == 409, "duplicate registration rejected")
    check(b.call("POST", "/login", {"email": email_a, "password": "wrong-password"})[0] == 401, "wrong credentials rejected")
    check(a.call("GET", "/session")[1]["email"] == email_a, "session restored")

    s, saved = a.call("POST", "/predict", PAYLOAD)
    check(s == 200 and isinstance(saved.get("id"), int), "prediction saved with an ID")
    check(abs(sum(saved["probabilities"]) - 1) < 1e-6 and saved["shap_contributions"], "probabilities and SHAP returned")
    check(bool(saved["stage_assessment"]["predicted_stage"]), "stage returned")

    bad = dict(PAYLOAD, age=999)
    n_before = len(a.call("GET", "/screenings")[1])
    check(a.call("POST", "/predict", bad)[0] == 400, "invalid input rejected")
    check(len(a.call("GET", "/screenings")[1]) == n_before, "failed prediction saved nothing")

    lo = a.call("POST", "/predict", dict(BORDERLINE, threshold=0.25))[1]
    hi = a.call("POST", "/predict", dict(BORDERLINE, threshold=0.75))[1]
    check(all(abs(x - y) < 1e-9 for x, y in zip(lo["probabilities"], hi["probabilities"]))
          and abs(lo["probabilities"][1] - 0.5388) < 5e-4, "probability stable across thresholds and matches baseline 0.5388")
    check(lo["prediction"] == 1 and hi["prediction"] == 0, "threshold 0.25 vs 0.75 flips the decision")

    rows = a.call("GET", "/screenings")[1]
    check(rows[0]["id"] == hi["id"], "history lists newest first")
    s, detail = a.call("GET", f"/screenings/{saved['id']}")
    check(s == 200 and detail["result"]["probabilities"] == saved["probabilities"] and detail["inputs"]["age"] == PAYLOAD["age"], "detail matches saved result")

    check(b.call("POST", "/register", {"name": "B", "email": email_b, "password": pw})[0] == 200, "register user B")
    check(b.call("GET", f"/screenings/{saved['id']}")[0] == 404, "other user's record is hidden")
    check(b.call("GET", "/screenings")[1] == [], "user B history is empty")

    a.call("POST", "/logout", {})
    check(a.call("GET", "/session")[0] == 401, "logout ends the session")
    check(a.call("POST", "/login", {"email": email_a, "password": pw})[0] == 200
          and len(a.call("GET", "/screenings")[1]) >= 3, "records survive sign-out and sign-in")
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
