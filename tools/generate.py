"""Generate a deterministic, entirely fictional three-node teaching example.

All numbers originate from a small arithmetic sequence below. No input files
or services are used to create the data. The check mode reads only the four
rendered JSON files and does not change them.
"""

import argparse
import json
import math
from pathlib import Path

NOTICE = "DEMO / Synthetic data only – not research evidence"
VERSIONS = ["v1", "v2", "v3"]
NODES = ["HAI", "H", "AI"]
EDGES = ["HAI-H", "AI-H", "HAI-AI"]
SCOPES = ["all", "three"]
MODELS = ["iv", "equal"]
GROUPS = {"domain": ["Visual", "Verbal", "Spatial"],
          "measure": ["Originality", "Elaboration"]}
DESIGN = {"HAI-H": (1, 0), "AI-H": (0, 1), "HAI-AI": (1, -1)}
CRITICAL = 1.95996398454
ARTIFACTS = ["Lantern", "Kite", "Orbit", "Compass", "Ribbon", "Prism"]
DATA = Path(__file__).absolute().parent.parent / "data"


def digits(value):
    """Use fixed precision and avoid negative zero in exported values."""
    return round(value, 8) or 0.0


def estimate(g, se, n):
    return dict(g=digits(g), se=digits(se), lo=digits(g - CRITICAL * se),
                hi=digits(g + CRITICAL * se), n=n)


def simulate():
    # One outcome per synthetic report. Each batch contains six three-arm
    # designs and six two-arm designs, with two dedicated to each edge.
    state = 73

    def draw(bound):
        nonlocal state
        state = (state * 48271) % 2147483647
        return state % bound

    studies, effects = [], []
    for wave, version in enumerate(VERSIONS):
        for i in range(12):
            rid = "S%03d" % (len(studies) + 1)
            three = i < 6
            domain = (i + wave) % 3
            measure = (i + wave) % 2
            attrs = dict(version=version, three=three,
                         domain=GROUPS["domain"][domain],
                         measure=GROUPS["measure"][measure])
            title = "Synthetic demo %s · %s exercise" % (rid, ARTIFACTS[i % 6])
            studies.append(dict(id=rid, title=title,
                                source="Synthetic record " + rid, **attrs))

            # Fictional arm scores in hundredths of a common scale. Each arm
            # has independent noise. The two human-reference contrasts from
            # a three-arm design share exactly the same human arm.
            arms = {
                "H": draw(31) - 15,
                "HAI": 12 + 7 * wave + 9 * domain + draw(93) - 46,
                "AI": 28 - 7 * wave - 18 * measure + draw(101) - 50,
            }
            arm_se = {node: 10 + draw(23) for node in NODES}
            edges = EDGES if three else [EDGES[(i + wave) % 3]]
            for edge in edges:
                left, right = edge.split("-")
                g = (arms[left] - arms[right]) / 100
                se = digits(math.sqrt(arm_se[left]**2 + arm_se[right]**2) / 100)
                values = estimate(g, se, 1)
                del values["n"]
                effects.append(dict(id="E%03d" % (len(effects) + 1), report=rid,
                                    edge=edge, network=not three or edge != EDGES[2],
                                    **attrs, **values))
    return studies, effects


def pool(rows, model):
    # There is only one outcome per report on any given edge. For equal
    # weights propagate the input variances with weights 1/n.
    variances = [row["se"]**2 for row in rows]
    weights = [1 / v if model == "iv" else 1 for v in variances]
    total = sum(weights)
    mu = sum(row["g"] * w for row, w in zip(rows, weights)) / total
    se = math.sqrt(sum(w*w*v for w, v in zip(weights, variances))) / total
    return estimate(mu, se, len(rows))


def direct(rows):
    return {model: {edge: pool([r for r in rows if r["edge"] == edge], model)
                    for edge in EDGES} for model in MODELS}


def network(rows):
    """Block-weighted least squares with Human as the zero reference."""
    reports = {}
    for row in rows:
        reports.setdefault(row["report"], {})[row["edge"]] = row
    # Information matrix [[a,b],[b,c]] and score vector [d,e].
    a = b = c = d = e = 0.0
    n = 0
    for block in reports.values():
        included = [r for r in block.values() if r["network"]]
        n += len(included)
        if len(block) == 1:
            r, = included
            x, y = DESIGN[r["edge"]]
            weight = 1 / r["se"]**2
            a += x*x*weight
            b += x*y*weight
            c += y*y*weight
            d += x*weight*r["g"]
            e += y*weight*r["g"]
        else:
            r, s, omitted = (block[key] for key in EDGES)
            assert included == [r, s] and not omitted["network"]
            assert abs(r["g"] - s["g"] - omitted["g"]) < 1e-9
            # Recover shared-arm covariance from the three pairwise SEs.
            # The third g is redundant and contributes no extra observation.
            v, w = r["se"]**2, s["se"]**2
            cov = (v + w - omitted["se"]**2) / 2
            det = v*w - cov**2
            assert det > 0 and 0 < cov < min(v, w)
            a += w / det
            b -= cov / det
            c += v / det
            d += (w*r["g"] - cov*s["g"]) / det
            e += (v*s["g"] - cov*r["g"]) / det
    det = a*c - b*b
    assert det > 0
    m1, m2 = (c*d - b*e) / det, (a*e - b*d) / det
    estimates = {}
    wins = {node: 0.0 for node in NODES}
    for edge, (x, y) in DESIGN.items():
        g = x*m1 + y*m2
        se = math.sqrt((c*x*x - 2*b*x*y + a*y*y) / det)
        estimates[edge] = estimate(g, se, n)
        # P-score averages the two pairwise normal-CDF contrasts.
        probability = 0.5 * math.erfc(-g / (math.sqrt(2) * se))
        left, right = edge.split("-")
        wins[left] += probability
        wins[right] += 1 - probability
    return estimates, {key: digits(value / 2) for key, value in wins.items()}


def summarize(rows):
    estimates, scores = network(rows)
    mods = {field: {level: direct([r for r in rows if r[field] == level])
                    for level in levels} for field, levels in GROUPS.items()}
    result = dict(reports=len({r["report"] for r in rows}),
                  direct_count=len(rows), network_count=sum(r["network"] for r in rows),
                  network=estimates, scores=scores, direct=direct(rows), moderators=mods)
    assert abs(sum(scores.values()) - 1.5) < 1e-7
    assert all(0 <= p <= 1 for p in scores.values())
    for model in MODELS:
        assert sum(e["n"] for e in result["direct"][model].values()) == len(rows)
        for field, levels in GROUPS.items():
            for edge in EDGES:
                n = sum(mods[field][v][model][edge]["n"] for v in levels)
                assert n == result["direct"][model][edge]["n"]
    return result


def build():
    studies, effects = simulate()
    history = []
    for k, version in enumerate(VERSIONS, 1):
        rows = [r for r in effects if r["version"] in VERSIONS[:k]]
        complete = [r for r in rows if r["three"]]
        all_result, three_result = summarize(rows), summarize(complete)
        assert all_result["reports"] == 12*k and three_result["reports"] == 6*k
        assert all_result["network_count"] == 18*k and three_result["network_count"] == 12*k
        history.append(dict(id=version, all=all_result, three=three_result))
    assert len({r["id"] for r in studies}) == len(studies)
    assert len({r["id"] for r in effects}) == len(effects)
    assert {r["report"] for r in effects} == {r["id"] for r in studies}
    meta = dict(latest=VERSIONS[-1], versions=VERSIONS, nodes=NODES, edges=EDGES,
                scopes=SCOPES, models=MODELS, moderators=list(GROUPS))
    return {"meta.json": meta, "history.json": {"versions": history},
            "forest.json": {"effects": effects}, "studies.json": {"studies": studies}}


def main():
    parser = argparse.ArgumentParser(description=NOTICE)
    parser.add_argument("--check", action="store_true",
                        help="Compare the generated files in memory without writing.")
    args = parser.parse_args()
    files = build()
    if not args.check:
        DATA.mkdir(parents=True, exist_ok=True)
    mismatches = []
    for name, payload in files.items():
        content = dict(demo=True, notice=NOTICE, **payload)
        encoded = (json.dumps(content, ensure_ascii=False, indent=2,
                              allow_nan=False) + "\n").encode("utf-8")
        file = DATA / name
        if args.check:
            if not file.is_file() or file.read_bytes().replace(b"\r\n", b"\n") != encoded:
                mismatches.append(name)
        else:
            file.write_bytes(encoded)
    if mismatches:
        raise SystemExit("Missing or stale synthetic data: " + ", ".join(mismatches))
    print(NOTICE)
    print("Checked" if args.check else "Generated", len(files), "JSON files")


if __name__ == "__main__":
    main()
