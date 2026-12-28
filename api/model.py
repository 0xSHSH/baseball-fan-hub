"""Walk-forward features. Games on the same day share pre-day records."""

from collections import defaultdict
from itertools import groupby
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, brier_score_loss


def forecast(history, day, home, away):
    records = defaultdict(lambda: [0, 0, 0])

    def features(a, b):
        def form(t):
            w, n, d = records[t]
            return (w + 5) / (n + 10), d / (n + 10)

        x, y = form(a), form(b)
        return [x[0] - y[0], x[1] - y[1]]

    X = []
    y = []
    for date, group in groupby(sorted(history), lambda g: g[0]):
        if date >= day:
            break
        batch = [g for g in group if g[4] != g[5]]
        for _, _, a, b, r, s in batch:
            X.append(features(a, b))
            y.append(int(r > s))
        for _, _, a, b, r, s in batch:
            for t, d in ((a, r - s), (b, s - r)):
                records[t][0] += int(d > 0)
                records[t][1] += 1
                records[t][2] += d
    if len(y) < 200 or min(records[home][1], records[away][1]) < 10:
        return None
    split = int(0.8 * len(y))
    if len(set(y[:split])) < 2:
        return None
    model = LogisticRegression().fit(X[:split], y[:split])
    p = model.predict_proba(X[split:])[:, 1]
    return dict(
        probability=float(model.fit(X, y).predict_proba([features(home, away)])[0, 1]),
        accuracy=accuracy_score(y[split:], p >= 0.5),
        brier=brier_score_loss(y[split:], p),
        test=len(p),
        training=len(y),
    )
