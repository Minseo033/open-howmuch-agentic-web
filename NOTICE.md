# NOTICE — third-party components and data

Open-HowMuch Agentic Storefront (this repository) is licensed under the MIT License (see `LICENSE`).
It builds on the following third-party works:

## 1. nsdeploy browser runtime — `runtime/`

- Source: https://github.com/cognizant-ai-lab/nsdeploy (browser runtime at commit `53a787c`, 2026-11-11),
  copied through the `agentify-website` skill of `cognizant-ai-labs/agentic-web`.
- License: **Apache License 2.0** — the full license text is in `runtime/LICENSE.txt`.
- The files were copied without modification. Each edited file carries a line near its top saying
  that it was changed by the agentify-website skill (toolbox `website_*` tools, partner limits).

## 2. agentify-website skill — `tools/agentify/`

- Source: https://github.com/cognizant-ai-labs/agentic-web, `skills/agentify-website/`
  at commit `a54a1e499ad0f8166752795cb13210b87b4eb0e9` (2026-12-22).
- License: **Apache License 2.0** (the `agentic-web` repository's `LICENSE`).
- Copied for reproducible builds (`tools/agentify/scripts/build_network.mjs`, `serve_site.mjs`,
  `check_partner.mjs`) and as the origin of `runtime/`, `site.js` and the test stand-ins.
- `runtime/README.md` explains how this runtime differs from nsdeploy.

## 3. Public data — `data/stores.js`

- Source: 행정안전부 「착한가격업소 현황」 (Ministry of the Interior and Safety, Korea), file data on
  공공데이터포털, dataset 3045247 — https://www.data.go.kr/data/3045247/fileData.do
- Terms: 이용허락범위 제한 없음 (no restriction on use; credit the source). The public data portal
  page states 비용부과무료 / 이용허락범위 제한 없음.
- Snapshot: 2026-11-30, taken from the HowMuch project's weekly public snapshot
  (`howmuch_backend/src/main/resources/stores-snapshot.json` in https://github.com/Minseo033/howmuch,
  commit `5f4137c1`), processed by `tools/build_dataset.py` (fields renamed and normalized; prices,
  addresses and coordinates kept; a few missing coordinates set to null; rows with no 시군 name
  get it from the road address).
- The data is provided as-is; prices may have changed since the snapshot date. Confirm with each
  store before visiting.

## 4. Fonts (page)

- The page uses the visitor's system fonts only and loads no web fonts or third-party scripts.
