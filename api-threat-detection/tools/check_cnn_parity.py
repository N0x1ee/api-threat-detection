"""Check that the NumPy char-CNN gives the same probabilities as the Keras model it was exported from.

    python tools/check_cnn_parity.py          (needs TensorFlow; run once after each export)
"""
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
from app.cnn_payload import CNNPayloadAgent  # noqa: E402

import keras  # noqa: E402

agent = CNNPayloadAgent(os.path.join(ROOT, "weights", "payload_cnn.npz"))
model = keras.saving.load_model(os.path.join(ROOT, "weights", "payload_cnn.keras"))
df = pd.read_csv(os.path.join(os.path.dirname(ROOT), "data", "processed", "payloads.csv.gz"))
texts = df[df["split"] == "test"].sample(300, random_state=1)["payload"].astype(str).tolist()
texts += ["1", "asc", "running shoes", "page 2", "John Smith", ""]
k = model.predict(np.array(texts, dtype=object), verbose=0)
n = np.array([agent.predict_proba(t) for t in texts])
print(f"{len(texts)} texts · max |NumPy - Keras| = {np.abs(k - n).max():.2e} · "
      f"same predicted class: {(k.argmax(1) == n.argmax(1)).mean() * 100:.1f}%")
