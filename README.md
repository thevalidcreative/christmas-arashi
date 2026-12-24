# Christmas Arashi 🎄

A Christmas-themed 2D action-platformer inspired by atmospheric
side-scrolling ninja games. Play as a Christmas ninja, explore snowy
environments, battle enemies, avoid deadly traps, collect gifts, and
work your way through a winter adventure.

> **Save Christmas. One level at a time.**

------------------------------------------------------------------------

## Table of Contents

-   [Overview](#overview)
-   [Game Features](#game-features)
-   [World and Levels](#world-and-levels)
-   [Controls](#controls)
-   [Technology Stack](#technology-stack)
-   [Getting Started](#getting-started)
-   [Available Scripts](#available-scripts)
-   [Project Structure](#project-structure)
-   [Progress and Offline Support](#progress-and-offline-support)
-   [Deployment](#deployment)
-   [Assets and Credits](#assets-and-credits)
-   [Development Notes](#development-notes)
-   [Contributing](#contributing)
-   [License](#license)

## Overview

Christmas Arashi is a browser-based action-platformer built around a
festive winter setting and fast-paced side-scrolling gameplay. Players
guide a ninja through dangerous environments, fight hostile creatures,
overcome platforming challenges, and collect Christmas gifts.

The visual direction combines dark, atmospheric environments with snowy
landscapes, cinematic lighting, and Christmas details. The game is
designed with mobile players in mind while also supporting desktop
browsers.

## Game Features

-   **Side-scrolling platforming:** Run, double jump, slide down walls,
    kick off them, and cross rafts, ice, and crumbling platforms.
-   **Ninja combat:** Strike with the sword, throw stars, and cut enemy
    shots out of the air.
-   **Dash and Speed Kill:** Dash through danger, or tap near a marked
    enemy to cross to it and cut it down in one move.
-   **Stealth:** Enemies that have not noticed you fall to a single blow
    from behind.
-   **Skills:** Spend the stars you earn on six skills, including the
    Frost Cloak and the Blizzard.
-   **Enemy encounters:** Fight guards, snowmen, elf archers, shielded
    nutcrackers, brutes, and frost wisps, each with its own behaviour.
-   **Final boss:** Face the Krampus King in a three-phase battle.
-   **Environmental hazards:** Watch out for spikes, falling icicles,
    swinging baubles, spinning blades, crushing bells, frost vents, wind, darkness, and deep drops.
-   **Gift collection:** Find the gifts in every level, some hidden in
    crates, and earn up to three stars.
-   **Checkpoints:** Lit trees save your place and restore your health.
-   **Level progression:** Finish a level to unlock the next.
-   **Mobile controls:** Multi-touch buttons with adjustable size and
    vibration.
-   **Desktop controls:** Play, and use every menu, with a keyboard.
-   **Responsive presentation:** Fits phones, tablets, and desktops, in
    landscape or portrait.
-   **Installable:** Add the game to your home screen and play offline.

## World and Levels

The Krampus King has stolen every gift in the north. Ten levels stand
between you and his throne.

| Level | Name | Environment and challenge |
| ---: | --- | --- |
| 1 | The Frozen Village | Learn the controls and face your first enemies. |
| 2 | The Snowfall Forest | Archers watch from the ridges, and the first rafts appear. |
| 3 | The Frozen River | Slippery ice and moving rafts. |
| 4 | The Abandoned Village | Fog, and nutcrackers whose shields block the front. |
| 5 | The Ice Cavern | Falling icicles and the first frost wisps. |
| 6 | The Frozen Mountains | A high climb through strong gusts of wind. |
| 7 | The Shadow Forest | Deep darkness, brutes, and frost vents. |
| 8 | The Christmas Fortress | Heavily guarded halls full of vents and swinging baubles. |
| 9 | The Dark Kingdom | Crumbling paths, ash, and the strongest enemies. |
| 10 | The Final Christmas Battle | Defeat the Krampus King and save Christmas. |

## Controls

| Action | Keyboard | Phone or tablet |
| --- | --- | --- |
| Move | `←` `→`, or `A` `D` | Arrow buttons on the left |
| Jump, and again in the air | `Space`, `↑`, or `W` | Large button on the right |
| Sword | `J` or `X` | Sword button |
| Throwing star | `K` or `C` | Star button |
| Dash, or Speed Kill near a marked enemy | `L` or `Shift` | Dash button |
| Slide down a wall, then kick off | Hold towards it, then jump | Same |
| Frost Cloak, once learned | `Q` or `U` | Cloak button |
| Blizzard, once learned | `E` or `I` | Snowflake button |
| Pause | `Esc` or `P` | Pause button |

In menus, use the arrow keys and `Enter`.

Phones play best in landscape. Held upright, the game asks you to rotate
the phone, or you can choose to continue upright.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| [Phaser 3](https://phaser.io/) | 2D game engine, rendering, scenes, input, and physics |
| [TypeScript](https://www.typescriptlang.org/) | Typed game logic and application code |
| [Vite](https://vite.dev/) | Development server and production build tooling |
| [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) | Web app manifest, service worker, and installability |
| [Vercel](https://vercel.com/) | Hosting and deployment |

The game runs in the browser and does not require a native mobile
application.

## Getting Started

### Prerequisites

Install the following before starting development:

-   [Node.js](https://nodejs.org/) version 22.18 or newer.
-   npm, which is included with Node.js.
-   Git.
-   A modern desktop browser for development and debugging.

### Installation

Clone the repository:

``` bash
git clone https://github.com/thevalidcreative/christmas-arashi.git
cd christmas-arashi
```

Install dependencies:

``` bash
npm install
```

Start the local development server:

``` bash
npm run dev
```

Open the local URL printed by Vite in your terminal. It is commonly:

``` text
http://localhost:5173
```

### Production Build

Create an optimized production build:

``` bash
npm run build
```

Preview the production build locally:

``` bash
npm run preview
```

Run the build before deploying to catch TypeScript, bundling, and
asset-path issues.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run build` | Check types and generate the production build. |
| `npm run preview` | Preview the production build locally. |
| `npm test` | Test the rules, the levels, and saving. |

[DEVELOPMENT.md](DEVELOPMENT.md) covers the browser tests: a bot that
finishes each level, multi-touch, and offline play. It also explains how
to change levels, artwork, and sound.

## Project Structure

``` text
christmas-arashi/
├── public/
│   ├── assets/                # Artwork, levels' painted ground, and audio
│   └── icons/                 # App icons and iOS start-up pictures
├── src/
│   ├── config/                # Player feel, enemies, traps, and artwork
│   ├── core/                  # Saving, screen size, quality, and PWA
│   ├── entities/              # Player, enemies, traps, and pickups
│   ├── levels/
│   │   ├── catalog.ts         # Name, weather, and music of each level
│   │   └── maps/              # Levels as plain text files
│   ├── logic/                 # Game rules, independent of Phaser
│   ├── rig/                   # Jointed characters, their moves, and cloth
│   ├── scenes/                # Loading, menus, gameplay, and ending
│   ├── systems/               # Input, camera, audio, and effects
│   ├── ui/                    # Buttons, panels, and touch controls
│   ├── world/                 # Scenery, weather, and the boss fight
│   ├── main.ts                # Application entry point
│   └── style.css
├── tests/                     # Unit tests and browser tests
├── tools/                     # Scripts that make the artwork and audio
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── DEVELOPMENT.md
└── README.md
```

## Progress and Offline Support

Unlocked levels, stars, skills, gifts, best times, scores, and settings are saved
in the browser on your device. They do not move between devices, and
clearing the browser's site data erases them.

The game can be installed from the menu on supported browsers. On an
iPhone or iPad, the install button explains how to use **Add to Home
Screen**.

After the first visit has finished loading, the menu and level 1 work
offline. Every other level works offline once you have opened it with a
connection. When a new version is available, the game offers to update
and keeps your progress.

## Deployment

Christmas Arashi is designed to be deployed as a static Vite application
on Vercel.

### Deploy with Vercel

1.  Push the project to a GitHub repository.

2.  Sign in to [Vercel](https://vercel.com/).

3.  Select **Add New → Project**.

4.  Import the GitHub repository.

5.  Confirm the build settings:

    | Setting | Value |
    | --- | --- |
    | Framework preset | Vite |
    | Build command | `npm run build` |
    | Output directory | `dist` |
    | Install command | `npm install` |

6.  Deploy the project.

Vercel can automatically build and deploy future commits pushed to the
connected repository.

### Deploy from the CLI

You can also deploy using the Vercel CLI:

``` bash
npm install -g vercel
vercel login
vercel
```

Deploy a production release with:

``` bash
vercel --prod
```

For PWA installation and service-worker updates, test the deployed HTTPS
site on the target mobile browsers. Development-server behaviour is not
a substitute for testing the production deployment.

## Assets and Credits

Created and developed by [thevalidcreative.com](https://thevalidcreative.com).

The artwork, sound effects, and levels are original and made for this
game. No Ninja Arashi assets, characters, or music are used.

The music is newly arranged from these tunes:

| Used for | Tune |
| --- | --- |
| Village, forest, and fortress | "Shchedryk", Mykola Leontovych |
| Menu | "God Rest Ye Merry, Gentlemen", traditional |
| Frost levels | "In the Bleak Midwinter", Gustav Holst |
| Dark levels | "Coventry Carol", traditional |
| Boss | Original, built on the "Shchedryk" figure |
| Ending | "Joy to the World", Lowell Mason |

The typefaces are Cinzel and Barlow Condensed, both under the SIL Open
Font License.

When adding an asset, check its licence, record its creator and source
here, and never use proprietary material from other games.

## Development Notes

A few principles help keep the project maintainable and the game
responsive:

-   Keep gameplay logic separate from menu and interface code.
-   Use reusable systems for player behaviour, enemies, combat, and
    level progression.
-   Configure levels through data rather than duplicating entire scene
    implementations.
-   Test touch controls on real mobile devices, including simultaneous
    inputs.
-   Profile performance on mid-range phones, not only development
    computers.
-   Keep visual effects efficient and clean up unused objects and event
    listeners.
-   Test keyboard, touch, pause, restart, and save behaviour after
    significant changes.
-   Verify the production build before every release.

## Contributing

Contributions, bug reports, and suggestions are welcome.

For a proposed change:

1.  Open an issue describing the problem or improvement.
2.  Keep changes focused and consistent with the existing architecture.
3.  Test the affected gameplay and responsive layouts.
4.  Confirm that `npm test` and `npm run build` both succeed.
5.  Submit a pull request with a clear summary of the changes.

## License

No license has been specified yet.

Until a licence is added to the repository, all rights are reserved by
the copyright holder by default. Add a `LICENSE` file before explicitly
permitting reuse, modification, or redistribution.

------------------------------------------------------------------------

**Christmas Arashi** --- A winter adventure. A fearless ninja. One
mission: save Christmas. 🎄

A game by [thevalidcreative.com](https://thevalidcreative.com)
