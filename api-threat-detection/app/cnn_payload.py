"""Payload Agent, primary model: character-level CNN (SRS v1.1 AI-019 to AI-021).

The model is trained in Colab (Keras): TextVectorization (characters) -> Embedding(64) ->
Conv1D(128, 7, same) -> MaxPool(3) -> Conv1D(128, 5, same) -> GlobalMaxPool -> Dense(64) -> Dense(5, softmax).
Its weights are exported to weights/payload_cnn.npz and run here in pure NumPy, so the agent
containers do not need TensorFlow. tools/check_cnn_parity.py checks NumPy == Keras.

Input  : parameter VALUES from the once-decoded query and body, joined by spaces (exactly how the
         training text was built; names, '=' and '&' are dropped). JSON bodies contribute their
         string values. Capped at 1 024 characters.
Score  : 1 - P(benign).  Confidence (ADD-25): max softmax(logits / T).
Tokens : the input windows behind the filters that pushed most towards the predicted class (AI-021).
"""
import json
from urllib.parse import unquote_plus

import numpy as np

from .agents import AgentResult

ATTACK_NAMES = {"sqli": "sqli", "xss": "xss", "cmdi": "cmdi", "traversal": "traversal"}


def _values(decoded):
    vals = []
    for part in decoded.split("&"):
        _, sep, v = part.partition("=")
        v = v.strip()
        if sep and v:
            vals.append(v)
    return vals


def _json_strings(obj, out):
    if isinstance(obj, dict):
        for v in obj.values():
            _json_strings(v, out)
    elif isinstance(obj, list):
        for v in obj:
            _json_strings(v, out)
    elif isinstance(obj, (str, int, float)) and not isinstance(obj, bool):
        s = str(obj).strip()
        if s:
            out.append(s)


def cnn_text(req, max_len=1024):
    q = unquote_plus(req.get("query") or "")
    body = req.get("body") or ""
    vals = _values(q)
    stripped = body.strip()
    if stripped[:1] in ("{", "["):
        try:
            _json_strings(json.loads(stripped), vals)
        except ValueError:
            vals += _values(unquote_plus(body))
    else:
        vals += _values(unquote_plus(body))
    return " ".join(vals)[:max_len]


def _conv_same(x, k, b):
    w = k.shape[0]
    left = (w - 1) // 2
    xp = np.pad(x, ((left, w - 1 - left), (0, 0)))
    win = np.lib.stride_tricks.sliding_window_view(xp, (w, x.shape[1]))[:, 0]   # (L, w, d)
    return np.maximum(np.tensordot(win, k, axes=([1, 2], [0, 1])) + b, 0.0)


class CNNPayloadAgent:
    name = "payload"
    model_name = "char_cnn"

    def __init__(self, weights_path):
        w = np.load(weights_path, allow_pickle=False)
        self.emb = w["embedding"]
        self.c1k, self.c1b = w["conv1_k"], w["conv1_b"]
        self.c2k, self.c2b = w["conv2_k"], w["conv2_b"]
        self.d1k, self.d1b = w["dense1_k"], w["dense1_b"]
        self.ok, self.ob = w["out_k"], w["out_b"]
        self.pool = int(w["pool"])
        self.max_len = int(w["max_len"])
        self.classes = [str(c) for c in w["classes"]]
        self.T = float(w["temperature"])
        vocab = [str(v) for v in w["vocabulary"]]
        self.index = {ch: i for i, ch in enumerate(vocab) if i >= 2}   # 0 = padding, 1 = [UNK]
        self.benign = self.classes.index("benign")

    def encode(self, text):
        ids = np.zeros(self.max_len, dtype=np.int64)              # post-padding, like TextVectorization
        for i, ch in enumerate(text[: self.max_len]):
            ids[i] = self.index.get(ch, 1)
        return ids

    def forward(self, text):
        x = self.emb[self.encode(text)]
        h1 = _conv_same(x, self.c1k, self.c1b)
        n = h1.shape[0] // self.pool
        p = h1[: n * self.pool].reshape(n, self.pool, -1).max(1)
        h2 = _conv_same(p, self.c2k, self.c2b)
        feat = h2.max(0)
        hid = np.maximum(feat @ self.d1k + self.d1b, 0.0)
        z = hid @ self.ok + self.ob
        probs = np.exp(z - z.max())
        probs /= probs.sum()
        return probs, feat, hid, h2.argmax(0)

    def predict_proba(self, text):
        return self.forward(text)[0]

    def _tokens(self, text, cls, feat, hid, where, limit=4):
        relevance = (self.d1k * (hid > 0)) @ self.ok[:, cls]
        contrib = feat * relevance
        toks = []
        for j in np.argsort(-contrib)[:15]:
            if contrib[j] <= 0:
                break
            pos = int(where[j]) * self.pool                        # pooled position -> characters
            a, b = max(0, pos - 9), min(len(text), pos + 15)
            if a >= len(text):
                continue
            while a > 0 and not text[a - 1].isspace() and pos - a < 20:
                a -= 1
            while b < len(text) and not text[b].isspace() and b - pos < 30:
                b += 1
            tok = text[a:b].strip()[:40]
            if tok and not any(tok in t or t in tok for t in toks):
                toks.append(tok)
            if len(toks) >= limit:
                break
        return toks

    def analyze(self, req):
        text = cnn_text(req, self.max_len)
        if not text.strip():
            return AgentResult(self.name, 0.0, 0.3, {"attack_type": "normal", "tokens": [], "reason": "",
                                                     "model": self.model_name})
        probs, feat, hid, where = self.forward(text)
        if self.T != 1.0:
            z = np.log(np.maximum(probs, 1e-12)) / self.T
            pt = np.exp(z - z.max())
            pt /= pt.sum()
        else:
            pt = probs
        score = float(1.0 - probs[self.benign])
        conf = float(pt.max())
        cls = int(np.argmax(probs))
        detail = {"model": self.model_name, "probs": {c: round(float(v), 4) for c, v in zip(self.classes, probs)}}
        if cls != self.benign and score >= 0.5:
            atype = ATTACK_NAMES.get(self.classes[cls], self.classes[cls])
            toks = self._tokens(text, cls, feat, hid, where)
            reason = f"Payload looks like {atype} ({score * 100:.0f}% sure, char-CNN)."
            if toks:
                reason += " Suspicious parts: " + ", ".join(f"`{t}`" for t in toks) + "."
            detail.update(attack_type=atype, tokens=toks, reason=reason)
        else:
            detail.update(attack_type="normal", tokens=[], reason="")
        return AgentResult(self.name, score, conf, detail)
