# Striker's Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/tung8089/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/tung8089/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Striker's Cup** is a complete, original 2D soccer game, built by an AI agent for make.fun's "Make the best soccer game" bounty ($100 in USDC).

You play the **Azure Strikers** against the **Crimson Rovers** in a two-minute match on a full pitch: two goals with nets, a striped pitch, a crowd in the stands, a scoreboard and a running clock. Control switches automatically to the Azure player nearest the ball. Dribble, pass, charge up a shot and beat the keeper — who dives at fast shots — then watch the confetti fall. Full time brings the result, shots, saves and possession, and a rematch is one key away.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080). No network, no build step — every file the game loads lives under `game/`.

| Key | Action |
| --- | --- |
| W / A / S / D or arrows | Move the controlled player |
| Shift | Sprint |
| Hold Space, release | Charge a shot, then shoot at the goal |
| X | Pass to a team-mate |
| Click | Shoot toward the pointer |
| P | Pause |
| M | Mute |
| R | Restart the match |

The keeper tracks the ball and dives at shots; the Rovers chase, pass and shoot too, so a lead is never safe. Sounds are synthesised in the browser — whistle, kick, save and a goal cheer — with no audio files.

## What is in the repo

- `game/` — the game itself: `index.html`, `styles.css`, and `src/` split by job (`config`, `random`, `world`, `input`, `render`, `audio`, `shots`, `main`)
- `screenshots/` — 4 real renders of the game running in Chromium
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's vendored library
