"""Start the system:  python run.py   then open http://localhost:8000"""
import os
import threading
import webbrowser

import sys

from app.auth import Auth, AuthError
from app.config import ConfigError, load_config
from app.fastfilter import RulesError
from app.pipeline import Pipeline
from app.server import create_app
from app.training import load_or_train

PORT = int(os.environ.get("PORT", 8010))

if __name__ == "__main__":
    try:
        cfg = load_config()
    except ConfigError as e:                      # FR-086: refuse to start, name the bad parameter
        raise SystemExit(f"config.json problem: {e}")
    if os.environ.get("UPSTREAM_URL"):           # Docker: point the gateway at the demo-api container
        cfg["gateway"]["upstream"] = os.environ["UPSTREAM_URL"]
        cfg["gateway"]["start_demo_api"] = False
    if cfg["gateway"]["start_demo_api"]:
        from demo_api.app import serve_in_thread
        serve_in_thread("127.0.0.1", cfg["gateway"]["demo_api_port"])
        print(f"  Demo shop API (protected, local only) -> http://127.0.0.1:{cfg['gateway']['demo_api_port']}")
    agents = load_or_train()
    # Use the models a teammate has already trained (do not retrain or modify them).
    # Behaviour: prefer the trained LSTM when it is available; fall back to the Markov baseline.
    models_cfg = cfg.get("agents", {}).get("models", {})
    if models_cfg.get("behavior") == "lstm":
        lstm_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "weights", "behavior_lstm.npz")
        if os.path.exists(lstm_path):
            from app.behavior_lstm import LSTMBehaviorAgent
            agents = (agents[0], agents[1], LSTMBehaviorAgent(lstm_path))
        else:
            print("  Trained behaviour LSTM not found; using the Markov baseline.")
    # Payload CNN is not trained yet (no weights): keep the n-gram baseline.
    if models_cfg.get("payload") == "cnn":
        cnn_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "weights", "payload_cnn.npz")
        if not os.path.exists(cnn_path):
            print("  Payload CNN weights not found; using the n-gram baseline (CNN not ready).")
    db_path = os.environ.get("AUDIT_DB", os.path.join(os.path.dirname(os.path.abspath(__file__)), "audit.db"))
    try:
        pipeline = Pipeline(agents, db_path, cfg=cfg)
    except RulesError as e:                       # FR-016 / SEC-030: bad rules file -> refuse to start
        raise SystemExit(f"rules file problem: {e}")
    import atexit
    atexit.register(pipeline.close)               # write any queued audit records, then close the database
    auth = Auth(db_path, cfg["auth"])
    try:
        for u in auth.seed_from_env(os.environ):
            print(f"  Created account {u!r} from environment variables")
    except AuthError as e:
        raise SystemExit(f"Could not create account from environment variables: {e}")
    if auth.user_count() == 0:                    # SEC-010: no default accounts, so ask for the first admin
        if not sys.stdin.isatty():
            raise SystemExit("No user accounts yet. Run:  python manage_users.py add <name> --role admin\n"
                             "or set ADMIN_USERNAME and ADMIN_PASSWORD before starting.")
        from manage_users import create_interactive
        print("\n  No accounts yet. Create the first administrator account.")
        create_interactive(auth, role="admin")
    app = create_app(pipeline, cfg, auth)
    frontend = os.environ.get("FRONTEND_URL", "http://127.0.0.1:5173")
    print(f"\n  React UI  ->  {frontend}"
          f"\n  API       ->  http://localhost:{PORT}"
          f"\n  Gateway   ->  http://localhost:{PORT}/gateway/<path>   (e.g. /gateway/products)"
          f"\n  Press Ctrl+C to stop.\n")
    if not os.environ.get("NO_BROWSER"):
        threading.Timer(1.2, lambda: webbrowser.open(f"http://localhost:{PORT}")).start()
    app.run(host="0.0.0.0", port=PORT, threaded=True, debug=False)
