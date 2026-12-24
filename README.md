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
-   [Planned World and Levels](#planned-world-and-levels)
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

The intended game experience includes:

-   **Side-scrolling platforming:** Run, jump, navigate platforms, and
    avoid hazards.
-   **Ninja combat:** Use close-range attacks to defeat enemies.
-   **Enemy encounters:** Face enemies with different movement and
    attack behaviours.
-   **Environmental hazards:** Watch out for spikes, falling icicles,
    dangerous drops, and other traps.
-   **Gift collection:** Find collectibles throughout each level.
-   **Checkpoints:** Resume from designated points after being defeated.
-   **Level progression:** Work through a sequence of increasingly
    challenging stages.
-   **Mobile controls:** Use on-screen touch controls designed for
    phones and tablets.
-   **Desktop controls:** Play with a keyboard.
-   **Responsive presentation:** Adapt the game layout to different
    screen sizes.
-   **Installable experience:** PWA support is intended to let players
    add the game to supported devices.

> Features can vary by release. Check the current build and release
> notes to see what is implemented and playable.

## Planned World and Levels

The adventure is structured around ten stages, each with its own
environment, hazards, and difficulty progression.

  ------------------------------------------------------------------------
                         Level Name                  Environment and
                                                     challenge
  ---------------------------- --------------------- ---------------------
                             1 The Frozen Village    Learn the basic
                                                     controls and face
                                                     your first enemies.

                             2 The Snowfall Forest   Navigate forest
                                                     platforms and more
                                                     dangerous encounters.

                             3 The Frozen River      Deal with slippery
                                                     surfaces and moving
                                                     platforms.

                             4 The Abandoned Village Explore deserted
                                                     paths filled with
                                                     enemies and traps.

                             5 The Ice Cavern        Avoid falling icicles
                                                     and navigate
                                                     underground passages.

                             6 The Frozen Mountains  Cross high platforms,
                                                     steep drops, and
                                                     exposed paths.

                             7 The Shadow Forest     Face tougher enemies
                                                     in a darker
                                                     environment.

                             8 The Christmas         Push through guarded
                               Fortress              routes and difficult
                                                     hazards.

                             9 The Dark Kingdom      Prepare for the final
                                                     confrontation against
                                                     stronger enemies.

                            10 The Final Christmas   Face the final boss
                               Battle                and fight to save
                                                     Christmas.
  ------------------------------------------------------------------------

Level availability depends on the current game build.

## Controls

### Desktop

The exact key bindings may depend on the current implementation. A
typical configuration is:

  Action       Input
  ------------ -----------------------
  Move left    `A` or `←`
  Move right   `D` or `→`
  Jump         `Space`
  Attack       Configured attack key
  Pause        `Esc`

### Mobile

On supported touch devices, the game is designed to provide:

-   Directional controls or a virtual joystick on the left side.
-   Jump and attack buttons on the right side.
-   Simultaneous touch input for movement and actions.

For the intended landscape gameplay layout, rotate your phone if the
game asks you to do so.

## Technology Stack

The project is built around the following technologies:

  -----------------------------------------------------------------------------------
  Technology                                      Purpose
  ----------------------------------------------- -----------------------------------
  [Phaser](https://phaser.io/)                    2D game engine, rendering, scenes,
                                                  input, and physics

  [TypeScript](https://www.typescriptlang.org/)   Typed game logic and application
                                                  code

  [Vite](https://vite.dev/)                       Development server and production
                                                  build tooling

  [Vercel](https://vercel.com/)                   Hosting and deployment

  PWA tooling                                     Web app manifest, service worker,
                                                  and installability
  -----------------------------------------------------------------------------------

The game runs in the browser and does not require a native mobile
application.

## Getting Started

### Prerequisites

Install the following before starting development:

-   [Node.js](https://nodejs.org/) (use a current supported LTS
    release).
-   npm, which is included with Node.js.
-   Git.
-   A modern desktop browser for development and debugging.

### Installation

Clone the repository:

``` bash
git clone <repository-url>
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

The default Vite scripts are usually:

  Command             Description
  ------------------- ---------------------------------------
  `npm run dev`       Start the local development server.
  `npm run build`     Generate the production build.
  `npm run preview`   Preview the production build locally.

Additional scripts may be available depending on the repository
configuration. Check `package.json` for the authoritative list.

## Project Structure

The exact structure may evolve as development continues. A maintainable
Phaser and TypeScript project can be organized like this:

``` text
christmas-arashi/
├── public/
│   ├── icons/                 # PWA icons
│   └── assets/                # Public static assets, if used
├── src/
│   ├── game/
│   │   ├── config/            # Phaser and game configuration
│   │   ├── scenes/            # Boot, loading, menu, and level scenes
│   │   ├── entities/
│   │   │   ├── player/        # Player controller and animations
│   │   │   └── enemies/       # Enemy entities and behaviours
│   │   ├── systems/           # Combat, health, checkpoints, and progression
│   │   ├── levels/            # Level data and level-specific configuration
│   │   └── utils/             # Shared game utilities
│   ├── ui/                    # Menus, HUD, and touch controls
│   ├── services/              # Save data and other browser services
│   ├── styles/                # Application styles
│   └── main.ts                # Application entry point
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

This is a suggested structure, not a guarantee of the current repository
layout. Keep the README aligned with the actual source tree as the
project changes.

## Progress and Offline Support

The intended player experience includes local progress saving, so
unlocked levels, completed stages, scores, and preferences can persist
between visits.

If PWA support is enabled in the deployed build, the game can also be
installed on compatible devices. A service worker may cache the
application shell and selected game assets to improve repeat loading and
provide limited offline access.

Offline availability depends on which assets have been cached. Features
that require a network connection will not work offline.

## Deployment

Christmas Arashi is designed to be deployed as a static Vite application
on Vercel.

### Deploy with Vercel

1.  Push the project to a GitHub repository.

2.  Sign in to [Vercel](https://vercel.com/).

3.  Select **Add New → Project**.

4.  Import the GitHub repository.

5.  Confirm the build settings:

      Setting            Value
      ------------------ -----------------
      Framework preset   Vite
      Build command      `npm run build`
      Output directory   `dist`
      Install command    `npm install`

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

Game artwork, sprites, sound effects, music, fonts, and other
third-party resources must be original or used in accordance with their
licences.

When adding an asset:

1.  Check its licence and permitted use.
2.  Keep attribution requirements where applicable.
3.  Record the creator and source.
4.  Do not use copyrighted Ninja Arashi game assets, characters, music,
    or other proprietary material.

Suggested sources for properly licensed resources:

-   [Kenney](https://kenney.nl/assets)
-   [OpenGameArt](https://opengameart.org/)
-   [itch.io Game Assets](https://itch.io/game-assets)

Add specific asset credits here as resources are selected and
integrated.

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
4.  Confirm that `npm run build` completes successfully.
5.  Submit a pull request with a clear summary of the changes.

## License

No license has been specified yet.

Until a licence is added to the repository, all rights are reserved by
the copyright holder by default. Add a `LICENSE` file before explicitly
permitting reuse, modification, or redistribution.

------------------------------------------------------------------------

**Christmas Arashi** --- A winter adventure. A fearless ninja. One
mission: save Christmas. 🎄
