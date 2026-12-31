# Character models: how they're made, and what we learned

The Captain is the first hero shown as pictures of a 3D model. Peter saw it in the game on 30 Dec 2026, said it's good for now, and asked for it to go into `main`. **Character design for heroes and Units is on hold until Peter starts it again.** On 31 Dec Peter started it for the neutral monsters: see [the Thornbeasts](#the-thornbeasts). Read this before making the next one.

![The Captain walking, turning and swinging the sword](feedback/character-models/captain-frames.png)

## Decided by Peter, 30 Dec

- **Claude does all the work in Blender.** Peter guides and approves, and doesn't use Blender.
- **The game stays 2D and shows pictures of 3D models.** No Unity, and no live 3D. Look again if most of a hero's Gear has to show, or if the game needs a camera that turns, a detailed 3D world or consoles.
- **The look for now is chunky and comic:** big head, hands and weapon, flat colors, dark edges. It's a stand-in. In the proper design phase Peter makes the vision in Recraft, and Claude builds it in Blender from that.
- **The Captain is a battle commander,** who fights with a sword up close.

The [six looks compared](feedback/character-models/six-styles.png) were three body shapes in two surfaces.

## The route

1. **Agree on the look.** Next time, start from Recraft drawings of the front, side and back. This step hasn't been tried.
2. **Build the model** from a script, not by hand: a change is then a changed number and a rerun.
3. **Give it a skeleton and movements.**
4. **Take the pictures,** in 8 directions. The Captain has 23 moments: 6 standing, 10 walking, 7 swinging. Each is taken twice: the figure, and only the cloth, so that the game can color it for each Player.
5. **Crop, add the dark edge and pack** them into two files, with a list of where each picture is.
6. **The game picks a picture** from where the hero faces and what it's doing: `src/client/hero-pictures.ts`.

## Rebuilding the Captain

Needs Blender (5.3.1 was used) and Python with Pillow. In Git Bash, from `art/captain`, with `blender` standing for the full path to `blender.exe`:

```sh
MODEL_ONLY=1 blender -b --factory-startup -P model.py -- chunky
blender -b build/chunky.blend -P movements.py -- build
blender -b captain.blend -P movements.py -- pictures figure 0 8
blender -b captain.blend -P movements.py -- pictures team 0 8
python pack.py
```

The pictures take about three minutes on Peter's laptop. `captain.blend` is kept in the repo, so a change to the movements alone can start at the second line, and a look at the model needs no rebuilding. `build/` isn't kept.

## The Thornbeasts

Every neutral monster, picked by Peter on 31 Dec 2026 from three looks (the others were stone giants and horned demons). The point was to make it **obvious when they're attacking**: eyes turn from yellow to orange, small ones rear up and pounce, big ones raise a claw and swipe, and the claws leave pale marks.

![A fight at the Core: the big monster raises its claw, then swipes](feedback/character-models/thornbeasts-in-game.png)

They have no skeleton. `art/thornbeasts/model.py` builds the monster afresh for each of 18 moments (4 standing, 8 walking, 2 winding up, 4 striking), so a new monster is a line in `SIZES`. From `art/thornbeasts`:

```sh
blender -b --factory-startup -P model.py -- all all all
python pack.py
```

For a quick look, name the kinds, moments and directions (`-- beast 0,13,15 1`), then `python look.py beast 0,13,15 1 build/look.png`.

- **`src/client/monster-moments.ts` picks the moment.** Damage lands as the strike starts, so the wind-up can't come before a first hit. In a fight the browser knows how long the attack takes to be ready again, and raises the claw 0.42 seconds before the next one is due.
- **They have no Team color,** so they're drawn straight from the sheet.
- **The two biggest are taken at 1.5 pixels** for each of the map's instead of 2, to save memory.

## What we learned

**About the look**
- **The camera looks down 42.8 degrees,** to match how the game squashes the ground (`SLANT`, 0.68). From there a helmet hides the face, so the Captain's head is tilted up 15 degrees. Design for the top of the head and the shoulders: they're what shows.
- **Big shapes read, small ones vanish.** A hero is about 60 pixels tall. The cape and the sword do most of the work.
- **Cloth in the Player's color has to be big,** and seen from every side: the cape, the crest and the chest.
- **Pictures don't scale up.** They're taken at twice the size they're shown at. Zooming in further, or larger screens, needs them taken again, larger.

**About movement**
- **The walk follows the ground covered, not the clock,** or the feet slide.
- **A hero turns only once it's well past halfway to the next direction,** or it flickers between two.
- **Damage lands as the attack starts,** so the sword is up at once and comes down fast.
- **Bake a pale sweep into the swing.** At this size the sword alone is hard to follow. The dark edge must leave the sweep out, which is why `pack.py` adds the edge and the game doesn't.

**About size and speed**
- **Crop and pack.** The Captain takes about 36 MB of memory, by calculation. Uncropped it would be 151.
- **WebP, not PNG:** 1.1 MB to download in place of 3.7.
- **Each hero adds about that much again,** so with more heroes, load only those in the match. The game never waits for them: until they arrive, the Captain is drawn from shapes. Waiting left a half-built page on screen.

**About Blender**
- It runs from scripts with no window, and needs no add-on or connector.
- It throws away materials nothing uses when it saves. Give them a fake user.

## What's missing

- **Talents, Level and Gear don't show on the Captain.** They did before, and Peter's rule is that every upgrade shows. In pictures each needs a layer of its own, or fewer of them show. **Decide this before the next hero.**
- **The Captain hits from further away than the sword reaches.** The basic attack still reaches 125. At 62, the Bulwark's reach, the sword touches. That was tried in the demo and left out, because it's a rule and James decides it. Two Combat scenarios put their target 100 away and would need moving.
- **Abilities, being hit and falling have no movements.**
- **The other four heroes and the Units** are still drawn from shapes, so the Captain and the monsters stand out.
- **Simple graphics shows the old Captain.**
- **Not checked:** how smooth it is on a real screen, a big battle, and any browser but headless Chromium.
