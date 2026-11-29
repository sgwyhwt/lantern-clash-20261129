# lantern-clash-20261129

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sgwyhwt/lantern-clash-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sgwyhwt/lantern-clash-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Lantern Clash — a two-player fighting game under the festival lanterns. Kiko the Ember Fox faces Mira the Tide Heron on a night rooftop: walk, jump, block, jab, kick, and spend a full meter on a Festival Burst projectile. Best of 3 rounds, 60 seconds a round, with hit sparks, hit-stop, screen shake and a K.O. finish.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080.

## How to play

Player 1 (Kiko): A/D move, W jump, S block, F jab, G kick, H special.
Player 2 (Mira): ←/→ move, ↑ jump, ↓ block, , jab, . kick, / special.
Click Start Fight or press Enter to begin; R rematches after the match ends. P pauses mid-round (press P again to resume). Landing hits builds meter; at 50 or more, the special fires a projectile across the stage. Blocking eats only chip damage. Screenshots are staged with `?shot=fight|cpu|sudden|title&seed=1` (see `shots.json`).

## Practice mode, combos and stages

- **Practice vs CPU**: on the title screen pick VS CPU (or press 2) and a difficulty — EASY, NORMAL or HARD (press C to cycle). The CPU approaches, retreats when hurt, blocks wind-ups and incoming projectiles, punishes whiffed attacks and fires its special on a full meter. P1 vs CPU plays by the same rules, timer and rounds as two-player mode.
- **Combos**: clean hits landed within 1.6 seconds of each other build a combo counter under the attacker's meter, shown from 2 hits up. Each extra hit deals a little less damage (12% less per hit, never below half), and the match-end screen calls out the best combo of the match as MAX COMBO.
- **Stages**: pick ROOFTOP, RIVERSIDE or TEMPLE COURT on the title screen (or press V to cycle). Each stage has its own palette, skyline and ambient particles — embers over the roofs, fireflies over the river, petals in the temple court — while the floor, walls and rules stay the same.
- **Sudden death**: if the clock runs out with both fighters on equal health, the round does not end — a SUDDEN DEATH banner goes up and the next damaging hit takes the round (a blocked hit still counts, since it deals chip damage). An untied clock still ends on time, to the healthier fighter.
- **Rematch & history**: after a match, R (or the REMATCH button) starts a fresh match with the same mode, difficulty and stage; CHANGE SETUP (or T) goes back to the title screen instead. The title screen shows the last three match results of the session, newest first.
- **Sound toggle**: M mutes or unmutes all synthesized sound, anywhere in the game, and the title screen has a SOUND button for the same. The setting lives only for the session — a reload starts loud again. The HUD always shows the current state so a silent game never looks broken.
- **Screenshots**: `?shot=fight|cpu|sudden|title&seed=1` — `cpu` stages a Hard-CPU practice bout on the riverside, `sudden` a tied round going to sudden death in the temple court.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6y9ng0ac&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
