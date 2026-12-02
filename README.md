# kitefall-storms

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/zhanxiaofei0818-dev/kitefall-storms/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/zhanxiaofei0818-dev/kitefall-storms/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**KITEFALL — 16 Storms** is a complete single-screen arcade shooter in plain JavaScript and Canvas — no libraries, no network, all art drawn procedurally in code. You pilot a paper kite over a flooded city through 16 storms against 4 drone types: hail drones chase and shoot, gust weavers strafe and spread fire, sleet skimmers lock a telegraphed lunge line and dash, anvil carriers burst in rings and launch drones — and storms 4, 8, 12 and 16 bring the Storm Mothership. The scoring rule pays for risk: let enemy bullets shave past your kite to graze them and raise your combo multiplier from x1 to x8 — every kill pays score times combo, and the combo decays if you play safe. Score sits at the top, hull lives in the top-left corner, the storm number top-right, and the combo bar runs along the bottom with live kill, graze and best-combo counters. Each storm carries a named objective and settles stars (clear / no hull damage / objective), coins fill a wallet that buys 5 upgrades (Twin Darts, Magnet Coins, Wing Kite, Storm Shield, Combo Sails), and progress saves in localStorage with a 16-storm select grid. Game over shows the final score plus a "What downed you" diagnosis: the killing enemy, damage-share bars by source, run stats, a concrete tip, and a replay of your last 20 seconds. After Storm 16, endless storms continue.

Controls: WASD/arrows move (the wind pushes you — lean into it), mouse aims, hold mouse or Space fires paper darts, Shift dashes with brief invulnerability, P/Esc pauses, R retries instantly, M mutes.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

To hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=8rphe70g&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
