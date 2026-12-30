# Iron Bay

A third-person 3D fitness game in the browser. Your character demonstrates bodyweight and gym exercises, counts out loud and sets the pace while you follow along for real. Logged sets build strength and visible muscle on the character, which unlocks strength jobs and daily explore missions around a small seaside city.

## Run it

It is a static page with no build step. Three.js loads from a CDN.

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser.

## Files

- `index.html`, `style.css`: page and HUD
- `js/main.js`: game loop, missions, HUD, map
- `js/world.js`: terrain, city, forest, beach
- `js/body.js`, `js/anim.js`, `js/character.js`: character body, animation, creator
- `js/data.js`: missions, NPCs, items, daily explore runs, thief job (`HEISTS`)
- `js/jobs.js`: missions with their own rules (fire, race, lost cat, tug of war, wedding cake, police dog)
- `js/workout.js`, `js/program.js`: workout plan and set tracking
