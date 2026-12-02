# ⚡ Volt Harvest

![Volt Harvest](https://make.fun/badge/best-arcade-game-20261201-2000.svg)
![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/ayangg88/volt-harvest-arcade/reward.svg)

Pilot a spark-bot in a storm-charged arena. Harvest volt orbs, dodge storm
mines and hunter drones, and ride the surge — one touch costs a life, and
you only have three.

## How to play

- **Collect volt orbs** — each orb is **+10**, and chaining orbs quickly
  builds a combo multiplier up to **×5**.
- **Dodge storm mines and hunter drones** — one touch costs a life.
  You have **3 lives**.
- **Dash** to escape — or dash *through* an orb for **+5** bonus.
- **Graze a drone** — a near-miss pays **+25**.
- **Clear every orb** to clear the wave: bonus **+50 × wave**, then the
  next wave brings more mines, more drones, and faster drift.
- **Storm surges** sweep the arena — a lightning wall or an orb shower.
  Watch for the warning banner.
- **Power-ups**: ◉ **Magnet** (orbs fly to you, 8s) · ⬢ **Shield**
  (blocks one hit) · **×2 Overcharge** (double points, 8s).

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrow keys / Mouse | Move the spark-bot |
| Space / Click | Dash (watch the cooldown bar) |
| Enter | Start |
| R | Play again instantly after game over |

Game over shows your **final score**, the wave you reached, your best
score, and **PRESS R TO PLAY AGAIN**.

## Run it

Open `game/index.html` in a browser, or serve the folder:

```sh
npx serve game
```

No build step, no network requests, no external assets — all sound is
synthesized in code with WebAudio.

## Files

- `game/main.js` — game loop and state machine
- `game/entities.js` — orbs, mines, drones, power-ups, player
- `game/waves.js` — wave layout, escalation, storm surges
- `game/render.js` — drawing and HUD
- `game/input.js` — keyboard + mouse
- `game/audio.js` — synthesized sound effects

Referral code: `ye9vf8mj`
