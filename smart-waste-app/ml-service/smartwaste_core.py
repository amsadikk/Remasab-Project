"""
Smart Waste Management System - core logic (simulation, prediction, routing, evaluation)
Case study: REMASAB, Kano metropolis (illustrative pilot zones)

Run:  python smartwaste_core.py
Needs: numpy, pandas, scikit-learn, matplotlib
All bin coordinates below are ILLUSTRATIVE. Replace them with surveyed bin
locations from your pilot zone before reporting results.
"""
import json
import math
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

# ----------------------------------------------------------------- settings
SEED = 42
HOURS_PER_DAY = 24
COLLECTION_HOUR = 8            # trucks leave the depot at 08:00
RESET_LEVEL = 3.0              # fill level (%) right after a bin is emptied
HORIZON = 24                   # prediction horizon in hours (next collection window)
ROAD_FACTOR = 1.3              # road distance ~ 1.3 x straight-line distance
FUEL_L_PER_KM = 0.35           # assumed truck consumption (litres per km)
DEPOT = (11.9700, 8.4850)      # illustrative depot location

ZONES = {
    "A": {"name": "Campus area",        "centre": (11.9780, 8.4700), "n_bins": 15, "rate": 0.6},
    "B": {"name": "Dense residential",  "centre": (11.9600, 8.5000), "n_bins": 15, "rate": 1.5},
}  # rate = average % of bin capacity filled per hour


# ----------------------------------------------------------------- bins
def make_bins(rng):
    rows = []
    bid = 0
    for z, cfg in ZONES.items():
        for _ in range(cfg["n_bins"]):
            lat = cfg["centre"][0] + rng.uniform(-0.012, 0.012)
            lon = cfg["centre"][1] + rng.uniform(-0.012, 0.012)
            mult = rng.lognormal(0, 0.35)            # each bin fills at its own pace
            rows.append(dict(bin_id=bid, zone=z, lat=lat, lon=lon, rate=cfg["rate"] * mult))
            bid += 1
    return pd.DataFrame(rows)


def hour_pattern(h):
    """Daily waste pattern: peaks in the morning and evening (mean = 1)."""
    p = 0.7 + 0.6 * np.exp(-((h - 9) / 2.5) ** 2) + 0.5 * np.exp(-((h - 19) / 2.5) ** 2)
    return p


_PAT = np.array([hour_pattern(h) for h in range(24)])
_PAT = _PAT / _PAT.mean()
_DOW = np.array([1.0, 1.0, 1.0, 1.0, 1.1, 1.2, 1.1])


def make_increments(bins, n_days, rng):
    """Hourly fill increments (% of capacity) for every bin: shape (n_bins, n_hours)."""
    n_h = n_days * HOURS_PER_DAY
    inc = np.zeros((len(bins), n_h))
    for t in range(n_h):
        h, d = t % 24, (t // 24) % 7
        base = bins["rate"].values * _PAT[h] * _DOW[d]
        noise = rng.lognormal(0, 0.25, len(bins))
        spike = (rng.random(len(bins)) < 0.01) * rng.uniform(5, 10, len(bins))
        inc[:, t] = base * noise + spike
    return inc


# ----------------------------------------------------------------- features
def features_at(fill_hist, t, hours_since, zone_code, hour, dow):
    """Feature vector for one bin at hour t, built only from past readings."""
    f = fill_hist
    now = f[t]
    d3 = now - f[max(t - 3, 0)]
    d6 = now - f[max(t - 6, 0)]
    d24 = now - f[max(t - 24, 0)]
    return [now, d3, d6, d24, hour, dow, zone_code, hours_since]


FEATURE_NAMES = ["fill_now", "change_3h", "change_6h", "change_24h",
                 "hour", "day_of_week", "zone", "hours_since_collection"]


# ----------------------------------------------------------------- training data
def build_training_data(bins, inc, rng, stride=2):
    """Simulate a history with irregular collections, then build (features, target) rows.
    Target = fill level HORIZON hours later if the bin were NOT collected in between."""
    n_b, n_h = inc.shape
    fill = np.zeros((n_b, n_h))
    since = np.zeros((n_b, n_h))
    cur = rng.uniform(10, 50, n_b)
    last = np.zeros(n_b)
    next_col = rng.integers(1, 4, n_b) * 24 + COLLECTION_HOUR
    for t in range(n_h):
        cur = np.minimum(100.0, cur + inc[:, t])
        fill[:, t] = cur
        since[:, t] = t - last
        due = (t >= next_col)
        if due.any() and t % 24 == COLLECTION_HOUR:
            cur = np.where(due, RESET_LEVEL, cur)
            last = np.where(due, t, last)
            next_col = np.where(due, t + rng.integers(1, 4, n_b) * 24, next_col)
    zone_code = (bins["zone"] == "B").astype(int).values
    X, y, meta = [], [], []
    for b in range(n_b):
        for t in range(24, n_h - HORIZON, stride):
            future = min(100.0, fill[b, t] + inc[b, t + 1:t + 1 + HORIZON].sum())
            X.append(features_at(fill[b], t, since[b, t], zone_code[b], t % 24, (t // 24) % 7))
            y.append(future)
            meta.append((b, t))
    return np.array(X), np.array(y), np.array(meta)


# ----------------------------------------------------------------- routing
def hav_km(a, b):
    R = 6371.0
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    d = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(d)) * ROAD_FACTOR


def dist_matrix(points):
    n = len(points)
    D = np.zeros((n, n))
    for i in range(n):
        for j in range(i + 1, n):
            D[i, j] = D[j, i] = hav_km(points[i], points[j])
    return D


def route_length(order, D):
    """order is a list of node indices; node 0 is the depot; route returns to depot."""
    path = [0] + list(order) + [0]
    return sum(D[path[i], path[i + 1]] for i in range(len(path) - 1))


def nearest_neighbour(D):
    n = D.shape[0]
    unvisited, order, cur = set(range(1, n)), [], 0
    while unvisited:
        nxt = min(unvisited, key=lambda j: D[cur, j])
        order.append(nxt)
        unvisited.remove(nxt)
        cur = nxt
    return order


def two_opt(order, D):
    best = list(order)
    improved = True
    while improved:
        improved = False
        for i in range(len(best) - 1):
            for j in range(i + 1, len(best)):
                cand = best[:i] + best[i:j + 1][::-1] + best[j + 1:]
                if route_length(cand, D) < route_length(best, D) - 1e-9:
                    best, improved = cand, True
    return best


def plan_route(bin_rows, optimise=True):
    """bin_rows: DataFrame of bins to visit. Returns (ordered bin_ids, km)."""
    if len(bin_rows) == 0:
        return [], 0.0
    pts = [DEPOT] + list(zip(bin_rows["lat"], bin_rows["lon"]))
    D = dist_matrix(pts)
    order = nearest_neighbour(D)
    if optimise:
        order = two_opt(order, D)
    ids = [bin_rows["bin_id"].iloc[i - 1] for i in order]
    return ids, route_length(order, D)


def plan_route_unordered(bin_rows):
    """Visit bins in the order they are stored (no optimisation) - comparison only."""
    if len(bin_rows) == 0:
        return 0.0
    pts = [DEPOT] + list(zip(bin_rows["lat"], bin_rows["lon"]))
    D = dist_matrix(pts)
    return route_length(list(range(1, len(pts))), D)


# ----------------------------------------------------------------- policy simulation
def run_policy(policy, bins, inc, model=None, threshold=75.0, days=None):
    """Simulate a collection policy over the increments `inc`.
    policy: 'fixed2' (all bins every 2 days), 'daily' (all bins daily), 'smart'."""
    n_b, n_h = inc.shape
    n_days = n_h // 24 if days is None else days
    zone_code = (bins["zone"] == "B").astype(int).values
    fill = np.zeros((n_b, n_h))
    since = np.zeros((n_b, n_h))
    cur = np.full(n_b, 30.0)
    last = np.zeros(n_b)
    total_km, visits, overflow_hours, fill_at_collect = 0.0, 0, 0, []
    for t in range(n_h):
        cur = np.minimum(100.0, cur + inc[:, t])
        overflow_hours += int((cur >= 100.0).sum()) if t >= 24 else 0
        fill[:, t] = cur
        since[:, t] = t - last
        day = t // 24
        if t % 24 == COLLECTION_HOUR and day >= 1:
            if policy == "daily":
                chosen = np.arange(n_b)
            elif policy == "fixed2":
                chosen = np.arange(n_b) if day % 2 == 0 else np.array([], dtype=int)
            else:
                X = np.array([features_at(fill[b], t, since[b, t], zone_code[b], t % 24, day % 7)
                              for b in range(n_b)])
                pred = np.minimum(100.0, model.predict(X))
                chosen = np.where(pred >= threshold)[0]
            for z in ZONES:                        # one truck per zone
                sel = [b for b in chosen if bins["zone"].iloc[b] == z]
                if sel:
                    ids, km = plan_route(bins.iloc[sel])
                    total_km += km
            visits += len(chosen)
            fill_at_collect.extend(cur[chosen].tolist())
            cur[chosen] = RESET_LEVEL
            last[chosen] = t
    eval_days = n_days - 1
    return dict(policy=policy, threshold=threshold, km=total_km, visits=visits,
               overflow_hours=overflow_hours, mean_fill_at_collection=float(np.mean(fill_at_collect)) if fill_at_collect else 0.0,
               days=eval_days, fuel_l=total_km * FUEL_L_PER_KM)


# ----------------------------------------------------------------- main experiment
def main():
    rng = np.random.default_rng(SEED)
    bins = make_bins(rng)
    results = {"n_bins": len(bins)}

    # 1. training history: 60 days; time split 45 / 15
    inc_hist = make_increments(bins, 60, rng)
    X, y, meta = build_training_data(bins, inc_hist, rng)
    split_t = 45 * 24
    tr, te = meta[:, 1] < split_t - HORIZON, meta[:, 1] >= split_t
    Xtr, ytr, Xte, yte = X[tr], y[tr], X[te], y[te]
    results["n_train"], results["n_test"] = int(tr.sum()), int(te.sum())

    models = {"Linear regression": LinearRegression(),
              "Random forest": RandomForestRegressor(n_estimators=150, min_samples_leaf=3,
                                                     random_state=SEED, n_jobs=-1)}
    pred_metrics, preds = {}, {}
    for name, m in models.items():
        m.fit(Xtr, ytr)
        p = np.minimum(100.0, m.predict(Xte))
        preds[name] = p
        flag_pred, flag_true = p >= 75.0, yte >= 75.0
        tp = int((flag_pred & flag_true).sum())
        pred_metrics[name] = dict(
            mae=float(mean_absolute_error(yte, p)),
            rmse=float(math.sqrt(mean_squared_error(yte, p))),
            r2=float(r2_score(yte, p)),
            flag_accuracy=float((flag_pred == flag_true).mean()),
            flag_precision=float(tp / max(flag_pred.sum(), 1)),
            flag_recall=float(tp / max(flag_true.sum(), 1)))
    results["prediction"] = pred_metrics
    rf = models["Random forest"]
    results["importance"] = dict(zip(FEATURE_NAMES, map(float, rf.feature_importances_)))

    # 2. route optimisation test on the same set of bins (all bins, per zone)
    route_tests = []
    for z in ZONES:
        sub = bins[bins["zone"] == z]
        pts = [DEPOT] + list(zip(sub["lat"], sub["lon"]))
        D = dist_matrix(pts)
        seq = list(range(1, len(pts)))
        nn = nearest_neighbour(D)
        opt = two_opt(nn, D)
        route_tests.append(dict(zone=z, bins=len(sub), unordered=route_length(seq, D),
                                nn=route_length(nn, D), nn_2opt=route_length(opt, D)))
    results["route_tests"] = route_tests

    # 3. policy comparison on a fresh 22-day period (day 1 = warm-up)
    rng_eval = np.random.default_rng(SEED + 1)
    inc_eval = make_increments(bins, 22, rng_eval)
    policies = [run_policy("fixed2", bins, inc_eval),
                run_policy("daily", bins, inc_eval),
                run_policy("smart", bins, inc_eval, model=rf, threshold=75.0)]
    results["policies"] = policies
    results["threshold_sweep"] = [run_policy("smart", bins, inc_eval, model=rf, threshold=th)
                                  for th in (60.0, 75.0, 85.0, 95.0)]

    # 4. figures
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(5, 4.4))
    ax.scatter(yte, preds["Random forest"], s=6, alpha=0.35, color="#2F5D8A")
    ax.plot([0, 100], [0, 100], "--", color="#B71C1C", lw=1)
    ax.set_xlabel("Actual fill level after 24 h (%)"); ax.set_ylabel("Predicted fill level (%)")
    ax.set_title("Random forest: predicted vs actual (test set)")
    fig.tight_layout(); fig.savefig("fig_pred.png", dpi=150); plt.close(fig)

    fig, axs = plt.subplots(1, 2, figsize=(8, 3.8))
    names = ["Fixed\n(every 2 days)", "Fixed\n(daily)", "Smart\n(proposed)"]
    cols = ["#9E9E9E", "#9E9E9E", "#2E7D32"]
    axs[0].bar(names, [p["km"] for p in policies], color=cols); axs[0].set_title("Total distance (km)")
    axs[1].bar(names, [p["overflow_hours"] for p in policies], color=cols); axs[1].set_title("Bin-hours overflowing")
    for a in axs: a.tick_params(labelsize=8)
    fig.tight_layout(); fig.savefig("fig_policy.png", dpi=150); plt.close(fig)

    fig, axs = plt.subplots(1, 2, figsize=(9, 4.2), sharex=True, sharey=True)
    sub = bins[bins["zone"] == "B"]
    for ax, optimise, title in ((axs[0], False, "Bins visited in stored order"),
                                (axs[1], True, "Nearest-neighbour + 2-opt")):
        if optimise:
            ids, km = plan_route(sub, True)
            order_df = sub.set_index("bin_id").loc[ids]
        else:
            order_df = sub.set_index("bin_id")
            km = plan_route_unordered(sub)
        xs = [DEPOT[1]] + list(order_df["lon"]) + [DEPOT[1]]
        ys = [DEPOT[0]] + list(order_df["lat"]) + [DEPOT[0]]
        ax.plot(xs, ys, "-", color="#2F5D8A", lw=1)
        ax.scatter(sub["lon"], sub["lat"], s=18, color="#2E7D32", zorder=3)
        ax.scatter([DEPOT[1]], [DEPOT[0]], s=60, marker="s", color="#B71C1C", zorder=4)
        ax.set_title(f"{title}\n{km:.1f} km", fontsize=9)
        ax.set_xlabel("Longitude"); ax.tick_params(labelsize=7)
    axs[0].set_ylabel("Latitude")
    fig.tight_layout(); fig.savefig("fig_route.png", dpi=150); plt.close(fig)

    with open("results.json", "w") as f:
        json.dump(results, f, indent=2)
    return results


if __name__ == "__main__":
    r = main()
    print(json.dumps(r, indent=2))
