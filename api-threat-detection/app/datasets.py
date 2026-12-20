"""Dataset adapters for the demo: synthetic, SR-BH 2020, payload seeds, uploads."""
import csv
import json
import os
import random
from urllib.parse import quote_plus

from . import srbh
from .traffic import ATTACK_KINDS, GENERATORS, attack_request, generate_session, normalize_endpoint

APP_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECT_ROOT = os.path.dirname(APP_ROOT)
SEED_ROOT = os.path.join(PROJECT_ROOT, "data", "seeds")
UPLOAD_ROOT = os.path.join(APP_ROOT, "uploads")
SEED_GROUPS = {"sqli": "sqli", "xss": "xss", "cmdi": "cmdi", "traversal": "traversal"}
_srbh_cache = None
_seed_cache = {}


def _srbh_rows():
    global _srbh_cache
    if _srbh_cache is None:
        _srbh_cache = srbh.load(splits=("test",))["test"]
    return _srbh_cache


def _seed_lines(kind):
    if kind in _seed_cache:
        return _seed_cache[kind]
    lines = []
    folder = os.path.join(SEED_ROOT, kind)
    if os.path.isdir(folder):
        for name in os.listdir(folder):
            path = os.path.join(folder, name)
            if os.path.isfile(path):
                with open(path, encoding="utf-8", errors="ignore") as f:
                    lines += [line.strip() for line in f if line.strip() and not line.startswith("#")]
    _seed_cache[kind] = lines
    return lines


def _counts(reqs):
    out = {}
    for r in reqs:
        key = r.get("expected_attack_type") or ("normal" if not r.get("label") else "attack")
        out[key] = out.get(key, 0) + 1
    return out


def list_datasets():
    out = [{
        "id": "synthetic",
        "label": "Synthetic traffic",
        "description": "Normal users, scanners, and known/obfuscated attacks from the local generator.",
        "counts": {"normal": 900, "sqli": 500, "xss": 500, "cmdi": 500, "traversal": 500, "recon": 200},
        "labels": ["normal"] + ATTACK_KINDS + ["recon"], "total": 3000,
    }]
    try:
        rows = _srbh_rows()
        counts = {}
        for r in rows:
            key = r.get("label") if r.get("is_attack") else "normal"
            counts[key] = counts.get(key, 0) + 1
        out.append({"id": "srbh", "label": "SR-BH 2020 (test split)",
                    "description": "Real captured HTTP requests with the original attack labels.",
                    "counts": counts, "labels": sorted(counts), "total": len(rows)})
    except Exception as e:
        out.append({"id": "srbh", "label": "SR-BH 2020 (unavailable)", "description": str(e), "counts": {}, "labels": []})

    seed_counts = {k: len(_seed_lines(k)) for k in SEED_GROUPS}
    out.append({"id": "seeds", "label": "Payload seed corpus",
                "description": "Attack strings from SecLists and PayloadsAllTheThings, injected into benign requests.",
                "counts": seed_counts, "labels": list(SEED_GROUPS), "total": sum(seed_counts.values())})

    uploads = []
    if os.path.isdir(UPLOAD_ROOT):
        for name in sorted(os.listdir(UPLOAD_ROOT)):
            if name.lower().endswith((".csv", ".json")):
                rows = _upload_rows(name)
                counts = {}
                for r in rows:
                    key = r.get("expected_attack_type") or "unknown"
                    counts[key] = counts.get(key, 0) + 1
                uploads.append({"id": f"upload:{name}", "label": name, "description": "Dropped dataset",
                                "counts": counts, "labels": sorted(counts), "total": len(rows)})
    return out + uploads


def preview(dataset, n=12):
    dataset = dataset or "synthetic"
    if dataset == "synthetic":
        rng = random.Random(1)
        reqs = generate_session(rng, "sqli", 1_700_000_000)[-n:]
        return [_row(r) for r in reqs]
    if dataset == "srbh":
        return [_row(r) for r in _srbh_rows()[:n]]
    if dataset == "seeds":
        out = []
        for kind in SEED_GROUPS:
            for line in _seed_lines(kind)[:3]:
                out.append({"method": "GET", "path": "/search", "query": "q=" + quote_plus(line[:120]),
                            "expected_attack_type": kind, "expected_is_attack": 1})
        return out[:n]
    if dataset.startswith("upload:"):
        return [_row(r) for r in _upload_rows(dataset.split(":", 1)[1])[:n]]
    return []


def _row(r):
    is_attack = bool(r.get("is_attack") or r.get("label") in (1, "1", True))
    label = r.get("label")
    kind = r.get("attack_type") or (label if is_attack and label not in (1, 0, "1", "0", True, False) else "normal")
    return {"method": r.get("method", "GET"), "path": r.get("path", "/"),
            "query": r.get("query", ""), "body": (r.get("body") or "")[:160],
            "expected_attack_type": kind, "expected_is_attack": 1 if is_attack else 0}


def _base(rng, source):
    user, ip = "u%05d" % rng.randint(0, 99999), ".".join(str(rng.randint(11, 220)) for _ in range(4))
    r = attack_request(rng, "sqli", False, user, ip, 0)
    r["source_dataset"] = source
    r["label"], r["attack_type"], r["expected_attack_type"] = 0, "normal", "normal"
    r["query"], r["body"] = "q=red+running+shoes", ""
    return r


def _inject(rng, base, kind, novel=False, source="injection"):
    payload = GENERATORS[kind][1 if novel else 0](rng)
    base = dict(base)
    base["query"] = ("name=" if kind == "traversal" else "q=") + quote_plus(payload)
    base["body"] = ""
    base["label"] = 1
    base["attack_type"] = kind
    base["expected_attack_type"] = kind
    base["source_dataset"] = source
    return base


def _synthetic(rng, sessions, attack_types, intensity, novel):
    kinds = attack_types or ATTACK_KINDS
    reqs, t = [], 1_700_000_000
    while len(reqs) < sessions:
        if rng.random() < intensity:
            kind = rng.choice(kinds)
            s = generate_session(rng, kind, t, novel=novel)
        else:
            s = generate_session(rng, "normal", t)
        for r in s:
            r["source_dataset"] = "synthetic"
            r["expected_attack_type"] = r.get("attack_type", "normal")
        reqs += s
        t = s[-1]["ts"] + 1
    return reqs[:sessions]


def _srbh_sample(rng, count, attack_types, intensity, novel, injection, seed):
    rows = _srbh_rows()
    count = min(count, len(rows))
    chosen = []
    for _ in range(count):
        row = rng.choice(rows)
        req = dict(row)
        original = req.get("label")
        req["source_dataset"] = "srbh"
        req["expected_attack_type"] = original if req.get("is_attack") else "normal"
        req["label"] = 1 if req.get("is_attack") else 0
        if injection and not req.get("is_attack") and rng.random() < intensity:
            kind = rng.choice(attack_types or ATTACK_KINDS)
            req = _inject(rng, req, kind, novel, "srbh+injection")
        chosen.append(req)
    for i, r in enumerate(chosen):
        r["ts"] = 1_700_000_000 + i
    return chosen


def _seed_sample(rng, count, attack_types, intensity, novel):
    kinds = attack_types or list(SEED_GROUPS)
    count = min(count, sum(len(_seed_lines(k)) for k in SEED_GROUPS))
    out = []
    for i in range(count):
        base = _base(rng, "seeds")
        if rng.random() < max(intensity, 0.5):
            kind = rng.choice(kinds)
            lines = _seed_lines(kind)
            payload = rng.choice(lines)[:160] if lines else "test"
            base["query"] = ("name=" if kind == "traversal" else "q=") + quote_plus(payload)
            base["label"], base["attack_type"], base["expected_attack_type"] = 1, kind, kind
            base["source_dataset"] = "seeds"
        base["ts"] = 1_700_000_000 + i
        out.append(base)
    return out


def _upload_rows(name):
    path = os.path.join(UPLOAD_ROOT, os.path.basename(name))
    if not os.path.exists(path):
        return []
    rows = []
    if path.lower().endswith(".json"):
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
            rows = data if isinstance(data, list) else []
    else:
        with open(path, encoding="utf-8-sig", newline="") as f:
            rows = list(csv.DictReader(f))
    out = []
    for r in rows:
        path_ = str(r.get("path") or r.get("endpoint") or "/")
        out.append({"method": str(r.get("method") or "GET").upper(), "path": path_,
                    "endpoint": normalize_endpoint(path_), "query": str(r.get("query") or ""),
                    "body": str(r.get("body") or ""), "headers": {}, "ip": "upload", "user": "upload",
                    "ts": 0, "label": int(str(r.get("expected_is_attack", "0")).lower() in ("1", "true", "yes")),
                    "attack_type": r.get("expected_attack_type") or "unknown",
                    "expected_attack_type": r.get("expected_attack_type") or "unknown",
                    "source_dataset": f"upload:{os.path.basename(name)}"})
    return out


def _upload_sample(rng, name, count, injection, attack_types, intensity, novel):
    rows = _upload_rows(name)
    if not rows:
        return []
    count = min(count, len(rows))
    out = []
    for i in range(count):
        req = dict(rng.choice(rows))
        req["ts"] = 1_700_000_000 + i
        if injection and not req.get("label") and rng.random() < intensity:
            req = _inject(rng, req, rng.choice(attack_types or ATTACK_KINDS), novel, req["source_dataset"])
        out.append(req)
    return out


def build(dataset, sessions, seed=99, attack_types=None, intensity=0.3, novel=False, injection=False):
    rng = random.Random(seed)
    if dataset == "srbh":
        return _srbh_sample(rng, sessions, attack_types, intensity, novel, injection, seed)
    if dataset == "seeds":
        return _seed_sample(rng, sessions, attack_types, intensity, novel)
    if dataset and dataset.startswith("upload:"):
        return _upload_sample(rng, dataset.split(":", 1)[1], sessions, injection, attack_types, intensity, novel)
    return _synthetic(rng, sessions, attack_types, intensity, novel)


def save_upload(filename, file_storage):
    os.makedirs(UPLOAD_ROOT, exist_ok=True)
    safe = os.path.basename(filename or "upload.csv")
    path = os.path.join(UPLOAD_ROOT, safe)
    file_storage.save(path)
    if safe.lower().endswith(".json"):
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
            if not isinstance(data, list) or not data:
                raise ValueError("JSON must be a non-empty list")
    elif safe.lower().endswith(".csv"):
        with open(path, encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            fields = reader.fieldnames or []
            if "method" not in fields or "path" not in fields:
                raise ValueError("CSV needs method and path columns")
    else:
        raise ValueError("only .csv and .json files are supported")
    return safe