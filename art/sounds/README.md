# Sound effects

`python make_effects.py` (needs numpy, scipy and ffmpeg) makes three versions of ten sounds into `out/`: A natural, B sci-fi, C playful. All of it is made in code, so there's no license to keep to.

Peter picked these on 31 Dec 2026, as a first pass: "some of these are not perfect or ideal, but they'll work". They're in the game as `src/client/sounds/<name>.mp3`. To swap one, copy another version over it.

| Sound | Version | Sound | Version |
|---|---|---|---|
| sword | C | gold | A |
| arrow | A | level | B |
| explosion | A | chest | B |
| building | B | wave | B |
| trained | C | attack | B |

What plays when is in `src/client/heard.ts`, and how loud in `src/client/sound.ts`.
