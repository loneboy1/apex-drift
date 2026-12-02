# APEX DRIFT — Midnight Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/loneboy1/apex-drift/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/loneboy1/apex-drift/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down 2D night-circuit racer, built for make.fun's **"Make the best racing game"** bounty. One serpentine night-city circuit, six cars, three laps — drift the hairpin, own the straight.

![start](screenshots/1-start.jpg)

## The race

- **The track:** a memorable serpentine loop — long start straight, a tight hairpin, S-curves across the north, a sweeping banked corner. Asphalt with red-white curbs, neon edge glow, grandstands and city lights around it, a checkered start/finish line.
- **The field:** you (#7, violet) against five rivals — VEX, NOVA, ORION, KESTREL and JUNO — each with its own silhouette, colour, skill and aggression. They follow the racing line, brake for corners, and rubber-band gently so the pack stays close all race.
- **The feel:** acceleration and braking physics with real grip, a handbrake that breaks the tail loose (skid marks + tyre smoke), grass that slows you down, boost pads on the straights, speed lines and camera shake at full tilt. Corners reward braking early.
- **The race:** 3 laps, start lights 3-2-1-GO, live lap counter, speed in km/h, position, race time, best lap, a minimap with every car, and a results screen with the full standings.

## Run it

```bash
node serve.ts
```

Then open http://localhost:8080/ — no build step, no network, everything is static files under `game/`.

## Controls

| Input | Action |
| --- | --- |
| Arrows / WASD | Steer, throttle, brake / reverse |
| SPACE | Handbrake / drift |
| P | Pause |
| M | Mute |
| R | Instant restart |
| Mouse | Click the menu buttons (start, resume, restart, race again) |

All sound is synthesised live with WebAudio (engine hum, skid, countdown beeps) — no audio files.

## Structure

```
game/
  index.html        page shell
  src/
    config.js       tuning constants + the six drivers
    track.js        circuit spline, racing line, laps, off-track
    car.js          car physics + drift
    ai.js           the five rival drivers
    input.js        keyboard + mouse
    audio.js        WebAudio synth (engine, skid, beeps)
    render.js       canvas drawing: track, cars, effects
    hud.js          HUD, minimap, menus, results
    main.js         game loop + states
    shots.js        staged screenshot scenes
    random.js       seeded RNG
```

Screenshots in `screenshots/` are real renders of this game's own code, taken in a browser at 1280×720.

Entered on [make.fun](https://make.fun/?ref=rrgyqrdf&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
