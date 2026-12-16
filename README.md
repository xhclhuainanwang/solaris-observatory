# SOLARIS · Solar System Observatory

Explore the Solar System in 3D, inspect ephemerides, and run numerical experiments in a browser.

**[Open the observatory](https://solaris-observatory.lnmanifold.chatgpt.site/)** · [中文说明](README.zh-CN.md) · [Scientific validation](dist/downloads/SOLARIS_Report.html) · [Data manifest](dist/downloads/SOLARIS_Data.json)

## Try these observations

- **Io entering Jupiter's shadow.** In Explore, select Jupiter and open its moon system. Select Io and look for the next eclipse while inside the Horizons cache window. The geometry uses spherical bodies and omits light time and rings.
- **Terrain at Olympus Mons.** In the Mars atlas, open the terrain panel and compare both grids at the default Olympus Mons coordinates. Export the transect to CSV to inspect the grid spacing and elevation samples.
- **Numerical orbit experiments.** Open the dynamics lab to vary initial conditions and inspect conservation diagnostics. The simulation is separate from the cached ephemerides.

## Run locally

Download and extract `SOLARIS_2.0.4.zip` from the [GitHub release](https://github.com/xhclhuainanwang/solaris-observatory/releases/tag/v2.0.4). From the extracted directory, start a static server with Python 3.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost:8080](http://127.0.0.1:8080/). The release ZIP ships with all dependencies and data. Renderer selection and a performance recorder are available in Display & controls.

## Reproduce the checks

Use Node.js 24 from the extracted release directory.

```sh
node tools/test.mjs
node tools/navigation.mjs
node tools/observatory.mjs
```

The 2.0.4 Horizons cache covers Jupiter, Saturn, and 13 of their moons from 2026-11-01 to 2027-03-01 TDB. The 8.08 m maximum withheld-sample residual tests interpolation within that cache. The data manifest describes the models used outside this interval.

## Data and attribution

See the [imagery and elevation credits](dist/maps/credits.json), the [scientific data manifest](dist/downloads/SOLARIS_Data.json), and the third-party notices in [dist/lib](dist/lib). Third-party materials retain their own terms. This repository is an independent project and does not imply agency endorsement. Public repository visibility does not grant an additional software license.
