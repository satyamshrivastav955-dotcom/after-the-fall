<div align="center">

<a href="https://satyam-after-the-fall.vercel.app"><img src="docs/images/film.webp" width="100%" alt="Twelve seconds of the opening film: someone taps Accept all, red eyes fill the screens, giant machines walk through a burning city, two small figures run, and one lamp comes on over a workbench."></a>

# AFTER THE FALL

**An interactive engineering chronicle: my portfolio, told as a hand-drawn film you can scroll through.**

*The world stopped working. I started building.*

[![Live site](https://img.shields.io/badge/Live_site-visit-E0A458?style=for-the-badge&labelColor=0B1418)](https://satyam-after-the-fall.vercel.app)
[![Résumé](https://img.shields.io/badge/R%C3%A9sum%C3%A9-read-E0A458?style=for-the-badge&labelColor=0B1418)](https://satyam-after-the-fall.vercel.app/resume/)

![Next.js 16](https://img.shields.io/badge/Next.js-16-0B1418?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-0B1418?logo=react&logoColor=61DAFB)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-0B1418?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.187-0B1418?logo=threedotjs&logoColor=white)
![GSAP 3](https://img.shields.io/badge/GSAP-3-0B1418?logo=greensock&logoColor=white)
![Playwright](https://img.shields.io/badge/Tested_with-Playwright-0B1418)

[The experience](#the-experience) · [Projects](#projects) · [Engineering](#engineering) · [Performance](#performance) · [Getting started](#getting-started) · [Documentation](#documentation)

</div>

---

## Overview

AFTER THE FALL is the portfolio of [Satyam Shrivastav](https://satyam-after-the-fall.vercel.app), a Computer Engineering student at VIT Pune who builds AI systems, security tools and full-stack products.

It opens with a thirty-second animated film, then lets the visitor walk through what is left of the city. Skills are played on a guitar neck, every project has a living scene of its own, and publications come out of a record crate. A small robot called K-7 helps along the way.

Three rules hold it together:

1. **The story is fiction. The work is not.** Lore is always tagged `IN-UNIVERSE`, and every technical claim is listed with its source in a [claims ledger](docs/claims.md).
2. **Drawn by code.** The film, the city and the project scenes are painted live in the browser. There is no video file.
3. **The spectacle is optional.** Without JavaScript, without WebGL or with reduced motion, the content is still all there.

## The experience

<table>
  <tr>
    <td width="50%"><img src="docs/images/opening.jpg" alt="The opening: the name Satyam Shrivastav over a ruined city at dusk"><br><b>Opening</b><br>A film, a name, and a robot check that K-7 keeps failing.</td>
    <td width="50%"><img src="docs/images/01-dead-city.jpg" alt="The Dead City: the education record on glass in front of a ruined Ferris wheel"><br><b>01 · The Dead City</b><br>Introduction and education, on a walk through the ruins.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/02-underground.jpg" alt="The Underground: skills as notes on a 3D guitar neck, with K-7 balancing on a string"><br><b>02 · The Underground</b><br>Skills as notes on a 3D guitar neck. Scroll to play, move the mouse to strum.</td>
    <td width="50%"><img src="docs/images/03-forge.jpg" alt="The Forge: the Oculyx project with boxes around walking figures and K-7 beside somebody who fell"><br><b>03 · The Forge</b><br>Ten projects, each with its own world, scene and evidence.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/04-archive.jpg" alt="The Archive: hackathon wins as printed posters"><br><b>04 · The Archive</b><br>Hackathon wins as posters, papers as records, GitHub activity as a skyline.</td>
    <td width="50%"><img src="docs/images/05-last-horizon.jpg" alt="The Last Horizon: two figures on a roof in front of the rising sun"><br><b>05 · The Last Horizon</b><br>Contact, and a sunrise with one lamp for every project you opened.</td>
  </tr>
</table>

There is also a plain, printable [résumé](https://satyam-after-the-fall.vercel.app/resume/) for anyone in a hurry.

## Projects

<img src="docs/images/projects.jpg" width="100%" alt="The ten project scenes side by side, each in its own colours">

| # | Project | What it is |
| :-: | --- | --- |
| 01 | [Oculyx](https://github.com/satyamshrivastav955-dotcom/oculyx) ([demo](https://satyamshrivastav955-dotcom.github.io/oculyx/)) | Private fall monitor on your own computer, experimental |
| 02 | [CallShield](https://github.com/satyamshrivastav955-dotcom/call-shield) | Multimodal scam and impersonation defense |
| 03 | [GraphQL-Sentinel](https://github.com/satyamshrivastav955-dotcom/graphql-demand-control-gateway) | GraphQL demand-control security gateway |
| 04 | [Hybrid AI NIDS](https://github.com/satyamshrivastav955-dotcom/hybrid-ai-nids) | Network intrusion detection and adaptive SOC |
| 05 | [NEXUS-1](https://github.com/satyamshrivastav955-dotcom/language-to-action-robot-agent) | Language-to-action robot agent, in simulation |
| 06 | [Face Blockchain](https://github.com/satyamshrivastav955-dotcom/face-blockchain-verification) | Verifiable image provenance |
| 07 | [TaskOrbit](https://github.com/satyamshrivastav955-dotcom/taskorbit) | Role-aware project delivery workspace |
| 08 | [Student Intelligence](https://github.com/satyamshrivastav955-dotcom/student-performance-prediction-system) | Explainable academic risk analysis |
| 09 | [WorksThere](https://github.com/satyamshrivastav955-dotcom/worksthere) | Clean-container project checker |
| 10 | [After the Fall](https://satyam-after-the-fall.vercel.app) | This portfolio, drawn by code |

The scenes are illustrations and say so on the page. Each card shows its strongest evidence together with its limits.

## Engineering

### Architecture

```mermaid
flowchart LR
  subgraph content["Typed content"]
    facts["Facts<br/>profile, projects, skills"]
    lore["Fiction<br/>world.ts"]
    stats["Activity snapshot<br/>stats.json"]
  end

  subgraph build["Build"]
    next["Next.js<br/>static export"]
    guard["Post-build check<br/>licensed audio only"]
  end

  subgraph browser["Browser"]
    html["Complete HTML"]
    canvas["Canvas 2D<br/>film, city, scenes, K-7"]
    webgl["WebGL<br/>guitar neck"]
  end

  facts --> next
  lore --> next
  stats --> next
  next --> guard --> cdn["Vercel"] --> html
  html -. enhances .-> canvas
  html -. enhances .-> webgl
```

The site is a fully static export with no backend. The HTML is complete on arrival, and the animated layers attach themselves to it afterwards.

### Decisions worth a look

| Problem | What was done | Where |
| --- | --- | --- |
| A film should feel hand-drawn and still scroll smoothly | Characters get a new drawing 8 to 30 times a second but move on every frame, as in traditional animation | [`film/stage.ts`](src/components/film/stage.ts) |
| Painting the film's sets froze the entrance for up to 1.7 s at a time | The page polls a WebGL fence instead of blocking on a pixel readback. Longest block afterwards: about 0.13 s | [`film/film.ts`](src/components/film/film.ts) |
| Ten live scenes on one page | Only scenes on screen are drawn, and each one hands its pixels back when it leaves | [`live/works.tsx`](src/components/live/works.tsx) |
| Glass panels cost frame rate | The blurred backdrop is drawn once and reused. Weaker devices get solid panels | [`film/film-mount.tsx`](src/components/film/film-mount.tsx) |
| Smooth scrolling often breaks keyboards and links | Only the mouse wheel is smoothed. Touch, keyboard, links and the scroll bar stay native | [`ui/smooth-scroll.tsx`](src/components/ui/smooth-scroll.tsx) |
| Fiction and facts share a page | They live in separate typed modules, and tests check that every project card carries its `IN-UNIVERSE` label | [`content/`](src/content) |

### Accessibility and privacy

- Works without JavaScript and without WebGL. `prefers-reduced-motion` gets a still layout with the same content.
- The film can be skipped at any time and starts silent unless the visitor chooses sound. Its story is also there as text.
- Automated axe checks find no serious or critical WCAG 2.1 A/AA violations on the tested pages.
- No analytics and no cookies. Fonts, music and images are self-hosted. Preferences stay in the visitor's browser.

### Quality

31 end-to-end tests run against the exported site, on a desktop and on a phone profile. They cover navigation, the entrance, the no-JavaScript and reduced-motion paths, accessibility, external-link safety and horizontal overflow from 320 to 1920 px. A few apply to desktop only.

## Performance

Production build at 1440 × 810, laptop on mains power, 25 December 2026:

| Scene | Frames per second |
| --- | ---: |
| Walk through the Dead City | 47–76 |
| Guitar neck | 97 |
| Project with its live scene | 127 |
| One project covering the next (full-screen blur) | 41 |
| Posters, records and skyline | 117–132 |
| Sunrise | 117 |

These are single runs on one machine, apart from the walk, so read them as a guide and not as a benchmark. The method, the earlier results and what is still open are in [docs/performance.md](docs/performance.md).

## Getting started

**You need** Node.js 20.9 or newer. The tests also need Google Chrome.

```bash
git clone https://github.com/satyamshrivastav955-dotcom/after-the-fall.git
cd after-the-fall
npm ci
npm run dev
```

Open <http://localhost:3000>.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Export the static site to `out/` and check its audio files |
| `npm start` | Serve the exported site at port 3000 |
| `npm test` | Run the end-to-end tests against `out/` (build first) |
| `npm run typecheck` | Check the types |
| `npm run lint` | Run ESLint |
| `npm run stats` | Refresh the GitHub and LeetCode snapshot |
| `npm run deploy` | Publish `out/` to Vercel |

### Changing the content

| To change | Edit |
| --- | --- |
| Name, education, achievements, publications | [`src/content/profile.ts`](src/content/profile.ts) |
| Projects | [`src/content/projects.ts`](src/content/projects.ts) |
| Skills | [`src/content/skills.ts`](src/content/skills.ts) |
| Public profiles | [`src/content/handles.json`](src/content/handles.json) |
| Story and other fiction | [`src/content/world.ts`](src/content/world.ts) |

A new or changed fact also belongs in [docs/claims.md](docs/claims.md), with its source.

### Deploying

```bash
npm run build
npm run deploy
```

> [!IMPORTANT]
> Always publish with `npm run deploy`, never with `vercel` in the project root. The script uploads only `out/`, so local reference files cannot end up online.

## Project structure

```text
src/
├── app/              Routes, metadata and global styles
├── components/
│   ├── film/         Opening film and city walk (Canvas 2D)
│   ├── live/         Project scenes, skyline, sunrise and K-7
│   ├── strings/      Guitar neck (React Three Fiber)
│   ├── opening/      Entrance and hero
│   ├── sections/     The five chapters as semantic HTML
│   ├── audio/        Music and sound
│   └── three/        Shared state; also the earlier 3D city, no longer mounted
├── content/          Typed content: facts, fiction and credits
└── lib/              Small helpers
tests/                Playwright end-to-end tests
scripts/              Build, deploy, asset and measuring tools
docs/                 Claims, performance, art direction and asset records
BLENDER/              Sources of the earlier 3D city
```

## Documentation

| Document | What is in it |
| --- | --- |
| [Claims ledger](docs/claims.md) | Every fact on the site, its source and how it is hedged |
| [Performance](docs/performance.md) | Measurements, methods and open issues |
| [Art bible](docs/art-bible.md) | Visual rules of the world |
| [Assets ledger](docs/assets-ledger.md) | Origin and licence of every asset |

## Credits and licence

Music by Kevin MacLeod ([incompetech.com](https://incompetech.com)): "Organic Grunge", "Neo Western" and "ZigZag", edited, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Typefaces: Syne, Manrope and Caveat, under the SIL Open Font License 1.1. Every third-party asset is listed on the [credits page](https://satyam-after-the-fall.vercel.app/credits/).

© 2026 Satyam Shrivastav. All rights reserved. No licence is granted for reuse of the code, artwork or text. Third-party assets keep their own licences.

---

<div align="center">

**Satyam Shrivastav** · Computer Engineering, VIT Pune

[Portfolio](https://satyam-after-the-fall.vercel.app) · [GitHub](https://github.com/satyamshrivastav955-dotcom) · [LinkedIn](https://www.linkedin.com/in/satyam-shrivastav-239557392/)

</div>
