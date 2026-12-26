# Claims ledger

Every fact the site states about Satyam, a project, a metric or a credential, with its source and the hedge the site uses.
Lore (anything from `src/content/world.ts`) is not a claim. It is always shown with the **IN-UNIVERSE** tag and is left out of this ledger.

**Status key**
- **repository-reported**: the project's own README / BENCHMARKS / docs state it. Nobody re-ran it for this portfolio, and the site says so.
- **user-supplied**: from Satyam's own content (ported from `PROJECTS\PORTFOLIO\src\content\*`). Not independently checked.
- **verified-here**: checked directly in this workspace on 2026-12-20 (file contents or local git config). Nothing was fetched from the network.
- **ported (catalog)**: carried over unchanged from the earlier, already-hedged PORTFOLIO catalog. Not re-read against the project repo in Milestone 1.

Paths are relative to `C:\Users\satya\` unless they start with `src/`.

## Profile, education, recognition

| Claim (as shown) | Where | Source | Status | Hedge |
|---|---|---|---|---|
| B.Tech, Computer Engineering, VIT Pune, 2024 — 2028 | Dead City, résumé, JSON-LD | `src/content/profile.ts` ← `PROJECTS\PORTFOLIO\src\content\profile.ts` | user-supplied | none needed (degree in progress, period shown) |
| CGPA 8.62 / 10 | Dead City, résumé | same | user-supplied | none |
| Hero role line "Computer Engineering · Software Developer · AI Systems" | Opening | `src/content/profile.ts` (`roleLine`), re-exported as `signal.role` | user-supplied (wording from the plan) | "Computer Engineering", never "Computer Science" |
| Based in Pune, Maharashtra, India | Dead City, résumé, vCard | `src/content/profile.ts` | user-supplied | none |
| Winner, Coimbatore Innovation Hackathon 2026 (with ARGUS) | Archive, résumé | `src/content/profile.ts` ← PORTFOLIO; `PROJECTS\cih certificate.jpg` exists | user-supplied (certificate file present, not inspected) | none |
| Winner, 1st rank, NewGen AI track, IKIGAI 2026, Indore (with antAI) | Archive, résumé | `src/content/profile.ts` ← PORTFOLIO; `PROJECTS\ikigai certificate.jpg` exists | user-supplied (certificate file present, not inspected) | none |
| Email, GitHub, LinkedIn, LeetCode handles | Horizon, nav, footer, résumé, vCard, JSON-LD | `src/content/profile.ts`, `src/content/handles.json` | user-supplied | none |

## Publications

| Claim | Where | Source | Status | Hedge |
|---|---|---|---|---|
| "Ensemble machine learning for semantic query threat detection in GraphQL APIs", IET Conference Proceedings Vol. 2026 Iss. 15 pp. 645–652, DOI 10.1049/icp.2026.3968, five authors | Archive, résumé | `src/content/profile.ts` ← PORTFOLIO | user-supplied (DOI not resolved here: no network) | none |
| Four further published papers (ICNGCIS 2025, ETMIS 2025, ICAST-2024, JCSEST 2026) | Archive, résumé | same | user-supplied | no DOI link is shown until one is supplied (`REPLACE_ME` in profile.ts) |

## Coding stats

| Claim | Where | Source | Status | Hedge |
|---|---|---|---|---|
| 716 GitHub contributions, last 12 months (@satyamshrivastav955-dotcom) | Archive | `src/content/generated/stats.json` (generated 2026-11-09 by `scripts/fetch-stats.mjs`, copied from PORTFOLIO) | verified-here (matches the file); the count itself is GitHub's | "Snapshot of public profile data taken 9 Nov 2026; not live." |
| 22 LeetCode problems solved (18 easy · 4 medium · 0 hard) | Archive | same | verified-here (matches the file) | same snapshot note |

`fetch-stats` was **not** run in Milestone 1. Run `npm run stats` to refresh.

## Projects (Forge cards and résumé)

The Forge card shows each project's **proof line** (`project.proof`) with its kind label. The other evidence entries feed the résumé now and the dossiers in Phase 04.

| Project | Claim on the card (proof line, condensed) | Source | Status | Hedge |
|---|---|---|---|---|
| Oculyx | Hardest test, new people and steep cameras: 123 of 266 falls found (46%), false alarm in 18 of 950 other clips (2%); the rules were fixed before it ran, and it ran once | github.com/satyamshrivastav955-dotcom/oculyx at `b7dffa4`: `README.md`, `BENCHMARKS.md` (the third test) | repository-reported (read 2026-12-26) | The 46% is always shown with the 2%; "Recorded, acted clips only; not yet tried on a live webcam or in a real home" |
| Oculyx | The vision model silenced 73 of the rule's 91 false alarms, and 13 of 136 real falls with them | `BENCHMARKS.md` | repository-reported | both halves are always shown together |
| Oculyx | On an RTX 4050 laptop (6 GB): 10 pictures a second, about 4 seconds from the start of a fall to the alert, 3.5 GB of graphics memory | `README.md`, `BENCHMARKS.md` | repository-reported | "about"; one laptop. The repository also reports 9 pictures a second while it checks a fall, and leaves out the way over the internet to a phone |
| Oculyx | RF-DETR Nano, IoU tracker and fall rule, incident stored in SQLite, Qwen3-VL-2B in 4 bits, dashboard, phone alert, answers from stored facts; no cloud, no telemetry, no face recognition | `README.md`, `docs/ARCHITECTURE.md` | repository-reported | Never called accurate, production-ready, medical or a safety device |
| Oculyx | Repository and live demo | both addresses, opened 2026-12-26 | verified-here | none |
| Oculyx | Grew out of ARGUS (`ai-surveillance`, now private) and two other experiments | `README.md`, "Where it comes from" | repository-reported | The Coimbatore hackathon was won with ARGUS and is never given as evidence for Oculyx |
| CallShield | Collaborative multi-client prototype | PORTFOLIO catalog | ported (catalog) | "No latency or detection-rate figure is presented as an independently validated benchmark." **See open question below.** |
| GraphQL-Sentinel | On a self-authored 990-operation held-out corpus, with the schema loaded: 100% of attacks stopped, 0% of heavy-but-legitimate queries blocked | `PROJECTS\GraphQL-Sentinel\BENCHMARKS.md` (run 2026-11-03), `README.md` | repository-reported (read here 2026-12-20) | "Repository-reported … Not a general guarantee." Evidence also states: CI 99–100, 47% heavy-legit blocked with shipped defaults and no schema, ML model added no measurable gain, slowest system measured (~107–134 req/s), self-authored corpus |
| GraphQL-Sentinel | `python -m pytest` → 199 passed; Docker Compose stack verified in GitHub Actions CI | `BENCHMARKS.md`, `README.md` | repository-reported | "Reported by the repository; not re-run for this portfolio." |
| GraphQL-Sentinel | Not production-ready: no live TLS, no real-traffic validation, no multi-node shared rate limiting; not a WAF or authorisation layer | `README.md` | repository-reported | stated as a limitation |
| GraphQL-Sentinel | Stack: Python, FastAPI, graphql-core, scikit-learn, React, TypeScript, Docker, Prometheus | `README.md`, `backend/requirements*` (graphql-core 3.3.1, scikit-learn 1.9.0) | repository-reported | none |
| GraphQL-Sentinel | Repository `github.com/satyamshrivastav955-dotcom/graphql-demand-control-gateway` | `git remote` of `PROJECTS\GraphQL-Sentinel` | verified-here (local remote config; public visibility not checked) | README: "historically GraphQL Sentinel" |
| Hybrid AI NIDS | CICIDS2017: ensemble F1 0.9988 at 0.0001 FPR on 566k test flows; recall 0.64 on an unseen-attack hold-out | PORTFOLIO catalog, from the repo README (`PROJECTS\EDI`, remote `hybrid-ai-nids`) | repository-reported, ported (README not re-read in M1) | "Repository-reported … Not re-run for this portfolio." |
| NEXUS-1 | Runs in MuJoCo with ground-truth state verification and error-vector retries | PORTFOLIO catalog; repo `PROJECTS\language-to-action-robot-agent` | ported (catalog) | "No physical-robot validation is claimed." |
| Face Blockchain | Canonical SHA-256 evidence digests anchored by a Solidity registry on Base Sepolia; embeddings stay off-chain | PORTFOLIO catalog; repo `PROJECTS\face-blockchain-verification` | ported (catalog) | "test network"; a match "is not proof of identity, authorship, or authenticity" |
| TaskOrbit | Four role-specific workspaces with deadline-conflict detection | PORTFOLIO catalog; repo `PROJECTS\TaskOrbit` | ported (catalog) | "In ongoing development; no real-team adoption or production scale is claimed." |
| Student Intelligence | 82.29% accuracy and 0.8282 macro-F1 on a 96-sample holdout | PORTFOLIO catalog; repo `PROJECTS\student-performance-prediction` | repository-reported (historical), ported | "Historical figures, not independently re-verified." |
| WorksThere | Takes only the files git tracks; installs, builds and tests them in a clean Docker or Podman container; answers WORKS, BROKEN or COULDN'T TELL | github.com/satyamshrivastav955-dotcom/worksthere at `9d60c75`: `README.md`, `docs/how-it-works.md` | repository-reported (read 2026-12-26) | none |
| WorksThere | One run on 100 randomly chosen GitHub projects it had never seen: 41 of 41 WORKS right, 18 of 31 BROKEN right, 28 no answer (2026-12-26) | `study/README.md`; counted again from `study/results/final-1-checked.tsv` | repository-reported; the counts match its result file | "Reported by the repository; not re-run for this portfolio." The BROKEN figure is always shown with the WORKS figure |
| WorksThere | The study missed its goal of 80 answers in 100 (72), and 3 WORKS answers on two earlier lists were wrong (129 of 132 right over all three) | `study/README.md`, `README.md` | repository-reported | stated as what the study missed |
| WorksThere | About 50 kinds of failure explained; Python, JS/TS, Go, Rust, Java, C/C++, C#, PHP, Ruby and more; CLI, GitHub Action and MCP server | `README.md`, `docs/causes.md`, `docs/agents.md`, `action.yml` | repository-reported | "usually a fix", never "always" |
| WorksThere | Python ≥ 3.12, MIT licence, no runtime dependencies in the base install; stack Python 3.12, Docker / Podman, GitHub Actions, pytest, mypy (strict), Ruff | `pyproject.toml` (`dependencies = []`, `strict = true`) | repository-reported | "base install": the terminal and MCP extras do have dependencies |
| WorksThere | Repository, website and PyPI links | the three addresses, opened 2026-12-26 | verified-here | version 1.0.0 on PyPI since 2026-12-26 |
| After the Fall | 31 end-to-end tests against the exported site, on a desktop and a phone profile; axe reports no serious or critical violations on the tested pages | `tests/`, run with `npm test` | verified-here | "Automated accessibility checks do not replace testing with people." |
| After the Fall | 41 to 132 frames per second across the scenes | `docs/performance.md` (production build, 1440 × 810, mains power, 2026-12-25) | measured here, mostly single runs | "measured on one laptop, mostly in single runs"; "not a benchmark" |
| After the Fall | Longest block after the first three seconds: 1.7 s before, about 0.13 s after | `docs/performance.md` | measured here on one laptop | "about" |
| After the Fall | Complete content without JavaScript, WebGL or motion; static export without a backend, analytics or cookies; no video in the film, city or scenes | the exported `out/`; the no-JavaScript and reduced-motion tests | verified-here | none |
| After the Fall | No repository link on the card or résumé | the repository is private | verified-here | set `repository` in `projects.ts` once it is public |
| All other repo links | `hybrid-ai-nids`, `language-to-action-robot-agent`, `face-blockchain-verification`, `taskorbit`, `student-performance-prediction-system` | `git remote` of the matching `PROJECTS\*` folder | verified-here (local remote config; public visibility not checked) | none |

## Drawings that carry data

| Drawing | What it shows | Source | Check |
|---|---|---|---|
| Archive skyline | One tower per 7 days of the snapshot, one lit window per contribution (716 across 53 towers). The dim buildings behind carry no data. | `src/content/generated/stats.json` via `src/lib/weeks.ts` | The daily counts add up to the 716 shown (checked 2026-12-22) |
| Project scenes | Illustrations of what each project does. No measurements; captioned "Illustration, not a screenshot". | `src/content/projects.ts` | none |
| K-7, everywhere on the page | Fiction. K-7 plays the skill labels, helps in the project scenes and pastes the posters. Nothing K-7 does stands for a result. On the skyline K-7 lights the same windows that carry the contribution counts. | `src/components/live/unit.ts`, `acts.ts`, `src/components/strings/rider.ts` | none |
| Lamps and "n / 10" | How many of the ten projects this visitor has opened in this tab. Not a statistic about Satyam. | `src/components/live/camp.ts` | Counted against the list of projects in the tests |
| Camp log lines | Fiction, one per project, always tagged IN-UNIVERSE | `campLog` in `src/content/world.ts` | none |

## Open questions for Satyam

1. **CallShield.** The catalog entry (LangGraph workflow, video deepfake signal, multilingual classifier, repo URL `…/call-shield`) differs from the current `PROJECTS\antAI\README.md` ("CallShield": wav2vec2 AntiDeepfake, ECAPA speaker mismatch, keyword-heuristic scam language, rule fusion, "research prototype"). That folder's git remote is `…/antAI`. The entry is unchanged until you say which repository and description are canonical.
2. **Publication DOIs** for the four papers without one.
3. **Production origin** (`profile.siteUrl`): enables canonicals, sitemap entries and the résumé QR code.
