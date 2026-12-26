# Creativity & AI simulator

**DEMO / Synthetic data only – not research evidence**

This static demonstration uses three fictional conditions, three cumulative versions and invented report titles. An arithmetic sequence creates every observation. It supports no scientific inference. The repository has no ingestion, authentication or external data source.

## Preview

Use Python 3.12 on a clean checkout. No packages are required.

```sh
python3 -B tools/generate.py --check
python3 -B tools/build.py --out _site
python3 -m http.server 8080 --bind 127.0.0.1 --directory _site
```

Open the local server through localhost. The page requires a secure context for its four integrity checks. Opening the HTML directly from disk does not provide the JSON service. The builder expects a clean repository and a fresh output directory. A separate output folder outside the repository also works.

## Pages review

1. Configure GitHub Pages to use GitHub Actions. Use the default main branch. Restrict the github-pages environment to main and add a reviewer where available.
2. Pushes and pull requests only validate. Review the synthetic generation script, all four JSON fingerprints, the site code and the intended main branch commit.
3. In Actions, select Synthetic Pages and run it manually against main. Enter the entire reviewed commit SHA. An empty input performs a check only. The workflow rejects a different revision.
4. Only the three frontend files and four data files enter the Pages artifact. To roll back, review a revert on main and approve that new revision.

The monthly synthetic dry run is scheduled for the first day at 04:17 UTC. It can also be started manually. It cannot deploy or modify the repository. It repeats the fictional build without changing the visible release.

## Simulation methods

Direct summaries use inverse variance or equal weighting on a common simulated scale. The network uses generalized least squares and accounts for the shared reference of each complete three-condition design. Other fictional records supply one direct comparison. Relative rankings use pairwise normal comparisons. All intervals in this example use normal quantiles.

Design filters change the network inputs. The comparison selector highlights one edge and controls the forest plot, group summaries, version trend and funnel plot. The network view shows inverse-variance summaries alongside the network estimates. Every downloaded record includes the demo label.

Keep this a synthetic-only repository. Do not add participant records, credentials, research inputs or any publication material.
