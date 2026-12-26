# Prompt draft: help me grow my portfolio, "AFTER THE FALL"

> Copy everything below the line into a chat with a person or an AI you want ideas from.

---

I'm Satyam Shrivastav, a B.Tech Computer Engineering student at Vishwakarma Institute of Technology (VIT), Pune (2024–2028). I'm building my developer portfolio as an interactive, cinematic website, and I want ideas for what to add next. Below is everything the portfolio has today, what is still empty or only planned, and the rules every idea has to follow. At the end is exactly what I'd like from you.

## 1. The concept

- **Name:** AFTER THE FALL — An Interactive Engineering Chronicle.
- **Tagline:** "The world stopped working. I started building."
- **World:** it looks like a lost 1990s Japanese cel-anime film set after a collapse. Autonomous machines turned on their creators and cities fell; survivors now rebuild in the ruins. The mood is rainy teal nights, fog, megastructure towers and warm amber lamps.
- **Main character:** THE ENGINEER, a young engineer in a long weathered blue-grey coat with messy dark hair and a shoulder bag. He stands in for me in the story. In the opening shot he walks past a giant (original, non-franchise) tracked machine.
- **The key rule:** the world is fiction, but **every project, number, award and credential is real** and taken from my own source documents. Fictional labels (codenames, "Sector 07", world-status readouts) are always tagged **IN-UNIVERSE**, and the real project name is always shown beside them. Limitations are stated honestly.
- **Recruiter-friendly by design:** everything important is plain, accessible HTML. The 3D is an enhancement on top. The site works without WebGL and without JavaScript, has a persistent menu, a skip-intro button and a plain résumé page.

## 2. How the site is structured

It is one long scrolling page, presented as five locations, plus a few separate pages.

**Opening (about 12 seconds, skippable at any time)**
- **Stage 00 · The World:** a crane shot over the ruined city, with "AFTER THE FALL // ARCHIVE 001", an in-universe world-status readout and a three-era timeline: The Age of Progress, The Machine Collapse, The Age of Survivors.
- **Stage 01 · The Last Signal:** the camera settles on a rainy street beside the machine. "SIGNAL DETECTED // HUMAN SUBJECT", then my name, the tagline, my role line (Computer Engineering · Software Developer · AI Systems) and two buttons: Explore Archive, and View Personnel Record (the résumé).
- **Stage 02 · Archive Activation:** terminal lines "boot" my personnel record.

**The five locations**

| # | Location | What it holds | State today |
|---|---|---|---|
| 01 | The Dead City | Introduction, "How I work" summary, education | Full 3D scene, built |
| 02 | The Underground | Skills as terminal readouts (5 groups) | Text panels; 3D scene planned |
| 03 | The Forge | 9 project cards | Text cards; 3D workshop planned |
| 04 | The Archive | Hackathon wins, publications, coding-activity snapshot | Text panels; 3D planned |
| 05 | The Last Horizon | Contact | Text panel; 3D planned |

**Other pages and features**
- `/resume`: an ATS-friendly "personnel record" with no images, ready to print.
- `/credits`: every third-party asset with its creator and licence.
- A contact card download (.vcf), sitemap, robots file, and a custom 404 page ("SIGNAL LOST").
- A persistent menu (01–05, Résumé, GitHub, Contact), a "signal clean / VHS" picture toggle and a pause-motion button.

## 3. The 3D part that is built (Dead City)

- **The scene:** a rain-soaked ruined street with towers fading into fog, shop shutters, signboards (no real brands), hanging cables, debris and six abandoned car wrecks.
- **The machine:** an original giant tracked machine with a scanning sensor head and amber lamps.
- **The Engineer** walks past the machine. As you scroll, the camera glides down the street, then dives into a maintenance shaft and fades to black into the Underground section.
- **Effects:** rain, fog, ash, flickering amber lights, wet-street reflections (desktop), a film-grain/VHS look, and cel shading with ink outlines.
- **Performance and fallbacks:** the quality level (high/medium/low) is picked automatically. Visitors without 3D, or who prefer reduced motion, see a still poster of the same frame.
- **Tech:** Blender (scripted in Python) → GLB models → glTF-Transform → Next.js 16 + React Three Fiber + GSAP. It is a static site with no backend.
- **Assets:** the city and machine are modelled procedurally by me. The character base, cars and some textures are free CC0 assets (Quaternius, Poly Haven), restyled and credited.

## 4. Content that is on the site now

**Education:** B.Tech Computer Engineering, VIT Pune, 2024–2028, CGPA 8.62/10.

**Achievements (2)**
- Winner, Coimbatore Innovation Hackathon 2026 (with ARGUS).
- Winner, 1st rank in the NewGen AI track, IKIGAI 2026, Indore (with antAI, a real-time scam and voice-clone detection app).

**Publications (5)**
- Real-time hybrid AI anomaly detection for GraphQL APIs (ICNGCIS 2025, CRC Press / Taylor & Francis).
- MediSmart, symptom and medication management (ETMIS 2025, Springer Nature).
- Personal finance tracker using OCR with Llama Vision (ICAST-2024, CRC Press).
- NASA Missions Dashboard (Journal of Computer Science Engineering and Software Testing, 2026).
- Ensemble machine learning for semantic query threat detection in GraphQL APIs (IET Conference Proceedings, 2026, with DOI).

**Projects (10 equal cards).** Each card has the real name, an IN-UNIVERSE codename, a summary, the stack, a proof line and its limitations.
1. **Oculyx:** a private fall monitor on your own computer. A small detector and a rule notice possible falls, and a 4-bit vision-language model takes a second look before the alert. In its hardest test it found 46% of the falls with a false alarm in 2% of the other clips. *(Grew out of ARGUS and two other experiments, and replaces them.)*
2. **CallShield:** multimodal scam and impersonation defence. Voice, video and message signals feed an explainable risk workflow. *(Its details are being reconciled with its latest README.)*
3. **GraphQL-Sentinel:** an open-source GraphQL security gateway. It parses each query, scores the risk with rules plus ML, and decides ALLOW / THROTTLE / BLOCK with an audit trail. Two papers are linked to it.
4. **Hybrid AI NIDS:** network intrusion detection combining supervised, anomaly and LSTM models, with a SOC dashboard and drift monitoring. A research implementation.
5. **NEXUS-1:** a language-to-action robot agent in MuJoCo simulation: local LLM planning, 6-DoF inverse kinematics, verified results.
6. **Face Blockchain:** image-provenance verification with face features, reverse image search, canonical evidence records and blockchain anchoring.
7. **TaskOrbit:** a role-aware project delivery workspace (React, TypeScript, Firebase).
8. **Student Intelligence:** explainable academic-risk prediction with SHAP, counterfactuals and a fairness audit.
9. **WorksThere:** one command that checks whether a project works on somebody else's computer, in a clean container, and says what is missing. *(Called ReproCheck before its 1.0.0.)*
10. **After the Fall:** this portfolio. A film, a city and a live scene per project, drawn by code in the browser, on top of a page that also works without JavaScript.

**Skills (5 groups):** Languages (Python, C++, C, Java, SQL, Solidity) · ML & data · Backend & data stores · Testing & practices · AI & tools.

**Coding activity:** a snapshot of my GitHub contributions and LeetCode progress.

**Contact:** email, GitHub, LinkedIn, LeetCode, the résumé page and the contact-card download.

## 5. What is empty or not built yet (the best places for new ideas)

- **Experience** (internships/jobs): empty, so it is hidden.
- **Certifications:** none listed.
- **Interests / the person behind the code:** empty.
- **Open-source contributions:** empty.
- **Availability line** (for example "open to ML / backend internships from …"): not set.
- **Résumé PDF download:** not linked yet.
- **Project media** (screenshots, demo videos): removed until I add the real files.
- **Project deep-dives:** planned dossier pages for Oculyx, GraphQL-Sentinel and Hybrid AI NIDS, plus architecture diagrams for all ten projects.
- **3D scenes for the other four locations:**
  - The Underground (terminals, workbenches)
  - The Forge (industrial workshop)
  - The Archive (records vault)
  - The Last Horizon (the road out)
- **Launch items:** domain, hosting, social share image.
- **Sound:** none so far (it would be off by default).

**Roadmap:** Phase 03 builds the remaining four 3D locations. Phase 04 adds project depth (dossiers, diagrams, a Forge inspection view). Phase 05 is polish and device testing. Phase 06 is launch.

## 6. Rules every idea has to follow

- **Real facts only:** no invented metrics, awards, credentials or experience. Results keep their limits and caveats.
- **Fiction is presentation only:** it must be marked IN-UNIVERSE and must never replace or blur a real fact.
- **Original world:** no copied franchise characters or designs (nothing that looks like Terminator or similar).
- **Works without the 3D:** accessible, keyboard-friendly and readable as plain HTML.
- **Fast:** the 3D must stay light enough for mid-range laptops and phones.
- **Free assets only:** CC0 first, every third-party asset credited, nothing paid.
- **Static site:** no backend server. Anything dynamic must work from static files or third-party embeds.

## 7. What I'd like from you

Please suggest ideas in these five areas:

1. **Content a recruiter would want** that is missing. For each, say what information you would need from me.
2. **Interactive or 3D ideas** for the Underground, Forge, Archive and Last Horizon that fit the post-apocalyptic 90s-anime world and also make the real content easier to understand.
3. **Better ways to present my projects:** dossiers, diagrams, demos, comparisons, evidence.
4. **Small details that delight** without slowing down a recruiter (easter eggs, transitions, sound, micro-interactions).
5. **Anything that might put a recruiter off** and should be simplified or cut.

For each idea, give:
- what it is
- where it goes (which location or page)
- why it helps
- effort (S / M / L)
- what you need from me

Then pick your **top 10** in priority order.
