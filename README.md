# archipelago-sky-courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Akd170396/archipelago-sky-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Akd170396/archipelago-sky-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Archipelago Sky Courier is a complete browser flight game: pilot a mail plane in chase or cockpit view over a hand-painted island chain — rice terraces, a smoking volcano, coral cays, boats and villages — thread eight golden rings against wind, fuel and hull limits, then land on the home runway for your grade. Mouse steers, W/S works the throttle, arrows pitch and bank, C swaps to the lit cockpit, and three missions (Island Courier, Monsoon Run, Dawn Patrol) change the wind, fuel and light. Altitude, speed and heading stay on the HUD beside a compass ribbon, chart and objective arrow.

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

The hand-in program copies the static game and screenshots to the output directory and writes the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- Mouse — steer (bank and pitch); hold the button for throttle
- W / S — throttle up / down; Arrow keys or A/D — pitch and bank
- C — chase / cockpit camera · P — pause · M — mute · R — restart sortie
- 1–3 on the title screen — choose a mission; Enter — fly

---

<sub>Entered on [make.fun](https://make.fun/?ref=s3svssng&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
