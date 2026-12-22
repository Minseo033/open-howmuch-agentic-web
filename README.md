# Open-HowMuch Agentic Storefront

> **[Open Agentic Web Challenge 2027](https://cognizant-agenticweb.devpost.com/) MVP** — 공개 스냅샷 11,207개 착한가격업소를 사람은 화면으로, 다른 AI 에이전트는 공개 `.json` 에이전트 네트워크와 브라우저 런타임으로 직접 검색·비교하는 오픈 에이전틱 웹 사이트.
>
> **상태 (2026-12-22)**: Private 프로토타입 저장소. 아직 외부 공개(Public 전환)·배포·Devpost 최종 제출 전입니다.

---

## 1. 무엇을 하는 사이트인가

- **사람을 위해**: 검색어(매장명·메뉴·주소), 시·도, 시군구, 업종, 최대 가격, 정렬로 11,207곳의 착한가격업소를 찾고, 카드에서 매장·메뉴·가격·전화번호를 보고, 최대 4곳을 **비교 목록**에 담습니다.
- **AI 에이전트를 위해**: 공개된 에이전트 네트워크 [`open_howmuch_storefront`](./open_howmuch_storefront.network.json)(프론트 에이전트 `howmuch_concierge`)가 같은 데이터를 도구 호출로 검색·조회·비교·통계 내고, 페이지의 비교 목록을 바꿉니다.
- **다른 에이전트 사이트를 위해**: `bridge/action-bridge.html` + `bridge/bridge-actions.js`로 5개의 공개 읽기 액션을 다른 에이전트 사이트의 방문자 브라우저에 제공합니다.
- **추론 비용·키**: 방문자가 고른 LLM 라우터와 방문자의 키(BYOK)로 브라우저 안에서 실행됩니다. 기본 라우터는 호스팅 Otari(`https://api.otari.ai/api/v1`, 모델 `alibaba/qwen3.8-flash`)이며, 사이트 코드·정적 파일에는 어떤 API 키도 없습니다.
- **기술**: 순수 HTML/CSS/JavaScript(ES modules) + JSON 정적 파일. 서버 코드 없음. 런타임은 공식 [agentify-website skill](https://github.com/cognizant-ai-labs/agentic-web/tree/main/skills/agentify-website)의 브라우저 런타임(nsdeploy runtime, Apache-2.0)을 수정 없이 복사해 씁니다(`runtime/`).

### English overview

**Open-HowMuch Agentic Storefront** turns a public snapshot of 11,207 Korean good-price stores (행정안전부 「착한가격업소 현황」, Ministry of the Interior and Safety) into an open agentic website that follows the [Worldwide Agentic Web MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md):

- a public **JSON agent network** (`open_howmuch_storefront.network.json`, manifest `agent-manifest.json`) with a front agent, `howmuch_concierge`, and two specialists, `store_finder` and `price_analyst`;
- a **browser runtime** (`runtime/`, copied unchanged from the official agentify-website skill) that runs the network in the visitor's browser on the visitor's own LLM key (default router: hosted Otari);
- a **web interface** to search the snapshot, add stores to a compare list, and chat with the agent;
- an optional **LLM/key settings interface** (the runtime's ⚙ AI model settings panel: Otari, OpenRouter, or any OpenAI-compatible provider);
- **site actions** (`site-actions.js`) that are the same functions the page's own buttons and form call, wrapped as `website_*` tools for the agents;
- an **action bridge** (`bridge/`) that lets other agent websites run this network in their visitors' browsers and call five public read actions.

---

## 2. 공식 스펙 대조 (Worldwide Agentic Web MVP Profile 0.3)

| 스펙 요구사항 | 이 사이트의 구현 | 증거 |
| --- | --- | --- |
| **§2 공통 멀티 에이전트 표현** — Neuro SAN 데이터 모델을 따른 선언적·데이터 전용 네트워크, 프론트 에이전트, 호출 스키마, 비공개 컨텍스트 기본 거부 | `open_howmuch_storefront.hocon` → 빌드 스크립트가 `open_howmuch_storefront.network.json` 생성(3 agents: `howmuch_concierge` → `store_finder`, `price_analyst`; JSON Schema 입력; `sly_data` 미사용 = 기본 거부) | `open_howmuch_storefront.network.json`, `tools/agentify/scripts/build_network.mjs --check` |
| **§3 브라우저 실행** — 정상 웹 페이지에서 JS로 그래프 실행, 내부 에이전트 위임, 도구 호출 | `runtime/`(nsdeploy 브라우저 런타임) + `site.js`(런타임 부팅) + `site-actions.js`(사이트 액션) | `index.html` `#agent-app`, `site.js` |
| **§3.1** — 파싱·검증, 스트리밍·도구 호출·위임·오류 전파, 같은 출처 사이트 액션, 쓰기 전 확인, 실행 한도 | 런타임이 네트워크 검증, `max_steps: 12`, 액션 스키마 검증. 이 사이트는 되돌릴 수 없는 액션(`irreversible`)이 없고, 유일한 쓰기 `set_compare_list`는 페이지에서 즉시 되돌릴 수 있음 | `tests/open_howmuch.test.mjs` |
| **§3.2 피어 네트워크 프로토콜** — `agent-manifest.json`, 네트워크 정의, 동의 카드, 기본 닫힘 정책 | `peer_policy.mode: "closed"`, `allowed_peers: []`(현재 호출하는 파트너 사이트 없음). 다른 사이트가 이 네트워크를 부를 때는 소스의 동의 카드와 런타임 정책을 따름 | `agent-manifest.json` |
| **§3.3 최소 공개 파일** — `agent-manifest.json`, 네트워크 정의, `links.json`, (선택) 코딩 도구 번들 | 모두 공개, CORS 허용(`_headers`, `serve_site.mjs`) | `agent-manifest.json`, `links.json`, `open_howmuch_storefront.network.json`, `agent-mcp.json`, `.well-known/` |
| **§3.4 브라우저 출처 요건** — 공개 아티팩트 CORS | `Access-Control-Allow-Origin: *` (매니페스트·네트워크·links·agent-mcp·well-known) | `_headers` (배포 시), `tools/agentify/scripts/serve_site.mjs` (로컬) |
| **§4 플러그형 추론** — 기본 라우터 + 선택적 BYOK, 키는 브라우저에만 | `llm_router`: Otari 기본 + BYOK. ⚙ AI 모델 설정 패널(런타임 제공). 키는 origin-scoped localStorage에만 저장, 매니페스트·프롬프트·액션 인자·피어 요청에 넣지 않음. 사이트 코드에 키 없음 | `agent-manifest.json` → `llm_router` |
| **§5 보안·프라이버시** — 신뢰하지 않는 지시, 동의 전 접촉 금지, 비공개 컨텍스트 예외적 전달, fail closed, 관찰 가능한 실행 | 파트너 사이트·MCP 서버·외부 스크립트 없음. 프롬프트는 도구 결과만 근거로 하도록 지시. 모든 읽기는 인자 검증 후 거부 시 `{ok:false, reason, field}` 반환 | `open_howmuch_storefront.hocon` `grounding_rules`, `data/store-core.js` |
| **§6 상호운용성 체크** — 2개 이상 에이전트, 기본/BYOK 경로, 내부 에이전트 + 사이트 액션 호출, 다른 출처의 네트워크를 동의 후 실행 | 3개 에이전트·6개 사이트 액션. 공식 `conformance/check_site.mjs` 로컬 검사 **PASS**(아래 7절) | `.work` 검사 로그 → `downloads/OpenAgenticWeb_2027/` 참고 |
| **대회 요건** — 공개 `.json` 명세 / `runtime` 파일 / 상호작용 UI / (선택) LLM·키 설정 UI / 웹사이트·다른 에이전트와 상호작용 및 호출 가능 | 위 모두 충족. 추가로 다른 에이전트 사이트가 부를 수 있는 브리지 포함 | 이 저장소 전체 |

> 참고: 공식 conformance 검사에서 `S2 site.https`는 로컬 `http://127.0.0.1` 검사라 WARN(정상)이고, `P2 page.model`은 Otari 키가 없어 실제 모델 요청을 건너뛴 INFO입니다. 공개 배포 시 HTTPS여야 합니다.

---

## 3. 에이전트 네트워크와 도구

**네트워크 이름**: `open_howmuch_storefront` · **프론트 에이전트**: `howmuch_concierge`
**네트워크 URL**(배포 후): `https://<host>/open_howmuch_storefront` — 예: `./open_howmuch_storefront`

| 에이전트 | 역할 | 도구 |
| --- | --- | --- |
| `howmuch_concierge` (front) | 방문자·다른 에이전트의 요청을 이해하고, 검색·조회는 `store_finder`에, 비교·통계는 `price_analyst`에 위임. 페이지의 비교 목록은 직접 관리 | `website_get_storefront_state`, `website_set_compare_list`, `store_finder`, `price_analyst` |
| `store_finder` | 지역·업종·메뉴·예산으로 매장 검색, 매장 1곳 조회 | `website_search_stores`, `website_get_store` |
| `price_analyst` | 매장 2~4곳 비교, 지역·업종·메뉴 가격 통계 | `website_compare_stores`, `website_summarize_prices` |

### 사이트 액션 (`site-actions.js`, `agent-manifest.json` → `actions.agentTools`)

| 액션 (`website_` 접두) | 효과 | 하는 일 |
| --- | --- | --- |
| `get_storefront_state` | read | 데이터셋 사실(11,207곳·스냅샷 날짜·출처), 시·도/업종별 커버리지, 페이지 사실(HTML), 페이지에 표시된 검색 결과, 비교 목록과 버전 |
| `search_stores` | read | `query`·`province`·`district`·`industry`·`maxPrice`·`sort`·`limit` 필터(AND)로 검색. `totalCount`와 매장 카드 반환 |
| `get_store` | read | `storeId` 한 곳의 전체 공개 레코드(메뉴·가격·전화·주소·좌표·같은 지역/업종 매장 수) |
| `compare_stores` | read | `storeIds` 2~4곳의 메뉴·가격, `sharedMenus`(둘 이상이 파는 같은 메뉴 이름의 가격), `cheapestOffer` |
| `summarize_prices` | read | 지역·업종·메뉴 키워드별 가격 통계(`offerCount`, `storeCount`, 최소·최대·중앙값·평균, 최저 5개, 메뉴별 그룹) |
| `set_compare_list` | write | 페이지의 비교 목록을 `storeIds`(0~4곳)로 교체(빈 배열이면 비움). 페이지에서 즉시 되돌릴 수 있음 |

- 모든 액션은 `App.page`의 메서드를 그대로 감쌉니다(페이지의 검색 버튼·폼·비교 버튼과 같은 함수).
- 액션 인자는 런타임이 JSON Schema로 검증하고, 사이트 함수는 잘못된 입력을 `{ok:false, reason, field}`로 돌려줍니다.
- **되돌릴 수 없는 액션은 없습니다**(주문·결제·예약·삭제 없음). 그래서 `site.js`의 `DIALOGS`는 비어 있습니다.
- 알려진 런타임 제약: agentify-website 스킬의 런타임은 `write` 액션을 확인 대화상자 없이 실행합니다. 이 사이트의 유일한 쓰기는 비교 목록뿐이고 페이지에서 즉시 되돌릴 수 있습니다.

### 다른 에이전트 사이트에 공유하는 액션 (`bridge/bridge-actions.js`)

- 공유(읽기 전용): `get_storefront_state`, `search_stores`, `get_store`, `compare_stores`, `summarize_prices`
- 비공유: `set_compare_list`(그 방문자의 페이지 상태)
- 브리지의 `get_storefront_state`는 페이지 자체가 없으므로 `search`·`compareList`를 반환하지 않고, `index.html`에서 읽은 공개 페이지 사실과 데이터 커버리지만 반환합니다.
- `callerOrigins: ["*"]`(모든 출처): 이 읽기들은 **공개 페이지가 이미 보여 주는 것과 같은 공개 스냅샷 데이터**만 반환하고 방문자 상태·개인정보가 전혀 없기 때문입니다. 오너가 범위를 좁히려면 `bridge/bridge-actions.js`의 `EVERY_SITE`를 호출 사이트 origin 목록으로 바꾸고 다시 빌드하면 됩니다.
- 네트워크가 호출하는 파트너 사이트·MCP 서버는 현재 없습니다(`allowed_peers: []`).

---

## 4. 데이터

- **출처**: 행정안전부 「착한가격업소 현황」 (공공데이터포털 데이터 3045247, 이용허락범위 제한 없음 · 출처표시). https://www.data.go.kr/data/3045247/fileData.do
- **스냅샷**: 2026-11-30 기준, 11,207개 매장 · 17개 시·도 · 11개 업종. 얼마고?(HowMuch) 프로젝트의 주간 스냅샷(`Minseo033/howmuch`, `howmuch_backend/src/main/resources/stores-snapshot.json`, 커밋 `5f4137c1`)에서 가져왔습니다.
- **빌드**: `python3 tools/build_dataset.py --snapshot stores-snapshot.json --out data/stores.js`
  - 레코드: `{id, name, province, district, industry, phone, address, lat, lng, menus: [[menuName, priceWon|null, rawPriceText?], ...]}`
  - 스냅샷의 비숫자 가격(예: `"8,000원"`, `"7,000(5,000)"`, `"무료"`)은 첫 숫자로 해석하고 원문을 `rawPriceText`에 보존합니다. 좌표가 0인 결측은 `null`로 둡니다.
- **알려진 한계**: 가격은 신고된 착한가격 메뉴 1~4개의 값이며 스냅샷 이후 바뀌었을 수 있습니다. 영업시간·리뷰·재고·사진·배달·쿠폰·예약은 없습니다. 방문자 위치를 알지 못하므로 에이전트는 지역을 먼저 묻거나 방문자가 준 지역만 씁니다.

---

## 5. 저장소 구조

```text
.
├── index.html                       # 페이지: 검색 UI, 비교 목록, 어시스턴트 마운트, 에이전트용 안내, 출처·한계
├── styles.css                       # 사이트 CSS + agentify-website 템플릿 assistant.css + 팔레트
├── script.js                        # 페이지 모듈: App.page (검색·비교·상태), ES module export
├── site.js                          # 런타임 boot(AssistantMount): GREETING, 사이트 액션 확인 처리
├── site-actions.js                  # 6개 사이트 액션 등록 (App.page 메서드 래핑)
├── data/
│   ├── stores.js                    # 생성된 공개 스냅샷 데이터 모듈 (DATASET, STORES 11,207) — 수동 편집 금지
│   └── store-core.js                # 순수 검색·비교·통계·검증 로직 (페이지·액션·브리지 공용)
├── open_howmuch_storefront.hocon    # 네트워크 원본 (진실의 원천)
├── open_howmuch_storefront.network.json  # 빌드 산출물 — 수동 편집 금지
├── agent-manifest.json              # 공개 매니페스트 (네트워크, 라우터, 정책, 액션, 링크 메타)
├── links.json                       # 피어 네트워크 링크 맵 (기본 바인딩 없음)
├── agent-mcp.json, .well-known/     # 빌드가 매니페스트에서 생성한 디스커버리 메타 — 수동 편집 금지
├── bridge/
│   ├── bridge-actions.js            # 다른 에이전트 사이트에 공유하는 5개 읽기 액션
│   ├── action-bridge.html           # 빌드 산출물 (브리지 프레임)
│   └── agent-manifest.json          # 빌드 산출물
├── runtime/                         # nsdeploy 브라우저 런타임 (agentify-website skill에서 수정 없이 복사)
├── tests/
│   ├── open_howmuch.test.mjs        # 14개 통합 테스트 (실제 런타임 + 스크립트 모델, LLM 호출 없음)
│   └── stub_*.mjs, scripted_model.mjs
├── tools/
│   ├── build_dataset.py             # stores-snapshot.json → data/stores.js
│   ├── run_conformance.sh           # 공식 conformance/check_site.mjs를 로컬 사이트에 실행
│   └── agentify/                    # cognizant-ai-labs/agentic-web의 agentify-website 스킬 복사본 (Apache-2.0)
├── _headers                         # Netlify/Cloudflare Pages용 CORS·CSP 헤더
├── NOTICE.md, LICENSE
└── package.json                     # type: module, npm scripts
```

---

## 6. 로컬에서 실행하기

필요: **Node.js 22+**, Python 3 (데이터 재생성 시), POSIX 셸.

```bash
# 1) 정적 서버 (공개 파일에 CORS 헤더를 붙여 줌)
npm run serve            # = node tools/agentify/scripts/serve_site.mjs . --port 8080
# 브라우저에서 http://127.0.0.1:8080/ 열기

# 2) 네트워크 빌드/검사 (HOCON을 고쳤을 때)
npm run build:network    # = node tools/agentify/scripts/build_network.mjs open_howmuch_storefront.hocon --manifest agent-manifest.json
npm run check:network    # --check: 생성 파일이 최신이고 경고·오류가 없는지

# 3) 테스트 (LLM 키 불필요)
npm test                 # = node --test "tests/*.test.mjs"

# 4) 공식 conformance 검사 (cognizant-ai-labs/agentic-web의 check_site.mjs)
bash tools/run_conformance.sh
```

- ⚙ **AI 모델 설정**에서 방문자는 자기 키를 넣거나 **Connect with Otari (US/EU)** / **Connect with OpenRouter**로 로그인합니다. 로컬(`localhost`, `127.0.0.1`)에서는 런타임이 저장한 설정을 쿠키에도 복사하므로(180일), 확인 후에는 설정에서 **Delete setup**을 누르고 탭을 닫으세요. 공개 도메인에서는 그 사이트의 브라우저 저장소에만 남습니다.
- `python -m http.server`는 CORS 헤더를 보내지 않아 다른 에이전트 사이트가 이 사이트를 부를 수 없습니다. `npm run serve`(또는 CORS를 설정한 정적 호스트)를 쓰세요.

### 데이터 다시 만들기

```bash
curl -sL -o stores-snapshot.json \
  https://raw.githubusercontent.com/Minseo033/howmuch/main/howmuch_backend/src/main/resources/stores-snapshot.json
python3 tools/build_dataset.py --snapshot stores-snapshot.json --out data/stores.js
```

---

## 7. 테스트·검증 결과 (2026-12-22, 로컬)

- `npm run check:network` → **OK** (오류·경고 0; 에이전트 3명, `website_*` 툴박스 6개)
- `npm test` → **14/14 통과** (Node v22.24.0). 한 모델 호출의 시스템 프롬프트 6,592자 + 도구 정의 3,016자 = 9,608자 (예산 16,000자 이내).
- 공식 `conformance/check_site.mjs http://127.0.0.1:8080/ --local-site` → **Result: PASS**
  - 파일 검사: S1, M1–M5, L1, N1–N12, F1, R1 모두 PASS, `S2 site.https`만 WARN(로컬 http라서 정상; 배포 시 HTTPS 필수).
  - 페이지 검사: P1(PASS), P3(PASS), P4(PASS — 되돌릴 수 없는 액션 없음), P5(PASS), P6(PASS). `P2 page.model`은 `CONFORMANCE_OTARI_API_KEY`가 없어 실제 모델 요청을 건너뜀(INFO). 실제 Otari 키가 있는 상태에서 `CONFORMANCE_OTARI_API_KEY=<key> node ...`로 한 번 더 확인하는 것을 권장합니다.
  - 상세 로그: `downloads/OpenAgenticWeb_2027/conformance_report.txt`

테스트가 확인하는 것: 네트워크 유효성·그라운딩 규칙, 매니페스트와 액션 일치, 브리지 공유 읽기 5개(이름·스키마·`callerOrigins`), 프론트 에이전트의 `website_get_storefront_state` 도구 호출과 호출 예산, 상태 읽기 내용, 각 검색 필터·정렬·경계값·거부 사유, `get_store`, `compare_stores`(공유 메뉴·최저가), `summarize_prices`(손 계산 기대값: 전남 칼국수 27개·중앙값 8,000원, 평택시 한식 102개·중앙값 8,000원, 서울 미용업 '커트' 313개·중앙값 10,000원), `set_compare_list`의 상태·화면 변화와 거부 시 무변화, 페이지 자체 폼/버튼과 동일 동작.

---

## 8. 배포 시 할 일 (아직 안 함 — 오너 단계)

1. 정적 호스팅에 이 폴더를 배포(Vercel/Cloudflare Pages/Netlify/GitHub Pages 등). 반드시 **HTTPS**.
2. `_headers`를 호스트가 지원하면 그대로 적용(Netlify·Cloudflare Pages). 다른 호스트는 아래 헤더를 수동 설정:
   - `Access-Control-Allow-Origin: *` → `agent-manifest.json`, `open_howmuch_storefront.network.json`, `links.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`
   - `Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'` → `runtime/sandbox-worker.js`
   - `bridge/`에는 `X-Frame-Options`나 `frame-ancestors`를 걸지 말 것(다른 사이트가 숨은 프레임으로 로드).
3. 브라우저에서 배포 URL을 열어 방문자 키로 질문을 시험하고, `CONFORMANCE_OTARI_API_KEY=<key> node conformance/check_site.mjs https://<host>/`로 실제 모델 요청까지 PASS 확인.
4. 저장소를 **Public**으로 전환(대회는 공개 사이트 + 오픈소스 취지를 요구)하고, 배포 URL과 커밋 해시를 기록.
5. (선택) [docs/agentic_websites.md](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md)에 PR로 사이트 등록, [NANDA Index](https://nandaindex.org/) 등록.
6. 2분 미만의 본인 육성 데모 영상(영어 권장)을 YouTube에 공개 업로드하고 Devpost에 제출. 자세한 요건과 대본은 `downloads/OpenAgenticWeb_2027/submission_guide.md` 참고.

---

## 9. 라이선스와 출처

- 이 저장소의 사이트 코드·에이전트 네트워크·문서: **MIT** (`LICENSE`).
- `runtime/` — [nsdeploy](https://github.com/cognizant-ai-lab/nsdeploy) 브라우저 런타임(수정본), **Apache License 2.0** (`runtime/LICENSE.txt`).
- `tools/agentify/` — [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) `skills/agentify-website` 스킬 복사본(커밋 `a54a1e499ad0f8166752795cb13210b87b4eb0e9`), **Apache License 2.0**.
- 데이터 — 행정안전부 「착한가격업소 현황」 (공공데이터포털 데이터 3045247, 이용허락범위 제한 없음·출처표시). 자세한 고지는 `NOTICE.md`.
