"""
Prediction service for the Smart Waste Management System.

POST /predict   {"features": [[fill_now, change_3h, change_6h, change_24h,
                                hour, day_of_week, zone, hours_since_collection], ...]}
             -> {"predictions": [fill level (%) expected 24 h from now, ...]}
GET  /health    -> status
POST /retrain   -> retrain the model from a fresh simulated history

The model is trained on simulated data (see smartwaste_core.py). When you have real sensor
readings, replace train_model() with code that builds (X, y) from them.
"""
import os

import joblib
import numpy as np
from flask import Flask, jsonify, request
from sklearn.ensemble import RandomForestRegressor

import smartwaste_core as sw

MODEL_PATH = os.environ.get("MODEL_PATH", "model.joblib")
N_FEATURES = len(sw.FEATURE_NAMES)

app = Flask(__name__)
_model = None


def train_model(seed=42):
    rng = np.random.default_rng(seed)
    bins = sw.make_bins(rng)
    inc = sw.make_increments(bins, 60, rng)
    X, y, _ = sw.build_training_data(bins, inc, rng)
    model = RandomForestRegressor(n_estimators=150, min_samples_leaf=3, random_state=seed, n_jobs=-1)
    model.fit(X, y)
    joblib.dump(model, MODEL_PATH)
    return model


def get_model():
    global _model
    if _model is None:
        _model = joblib.load(MODEL_PATH) if os.path.exists(MODEL_PATH) else train_model()
    return _model


@app.get("/health")
def health():
    return jsonify(status="ok", features=sw.FEATURE_NAMES, model_ready=_model is not None)


@app.post("/predict")
def predict():
    body = request.get_json(silent=True) or {}
    rows = body.get("features")
    if not isinstance(rows, list) or not rows:
        return jsonify(error="'features' must be a non-empty list"), 400
    try:
        X = np.array(rows, dtype=float)
    except (TypeError, ValueError):
        return jsonify(error="features must be numbers"), 400
    if X.ndim != 2 or X.shape[1] != N_FEATURES:
        return jsonify(error=f"each row needs {N_FEATURES} values: {sw.FEATURE_NAMES}"), 400
    preds = np.clip(get_model().predict(X), 0, 100)
    return jsonify(predictions=[round(float(p), 2) for p in preds])


@app.post("/retrain")
def retrain():
    global _model
    _model = train_model()
    return jsonify(status="retrained")


if __name__ == "__main__":
    get_model()  # train (first run) or load before accepting requests
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))
