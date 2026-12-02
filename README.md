# Huff and Puff

A calm-down tool for children, on the BUSY Bar. When a feeling gets big (anger, worry, too much excitement at
bedtime), slow breathing is one of the simplest ways to settle, and a picture to breathe along with turns it into
something a child wants to do. A child picks a picture with the wheel, presses Start, and breathes along with it: a
dandelion grows its seeds as they breathe in and they blow away as they breathe out; five birthday candles light one
by one and are blown out one by one; a volcano rumbles on a big breath in and erupts on a loud "Ahhh"; a balloon fills
and lets its air out; a pinwheel spins; a soap bubble grows from its wand and floats off. A big word says what to do
(IN, then BLOW, OUT or AHHH), the breath out is always the longer, and after one to three minutes each picture has its
own happy ending.

<img src="screenshots/front-2@8x.png" width="576" alt="Dandelion, breathing in: IN in big green letters; the dandelion's seeds growing out">
<img src="screenshots/front-1@8x.png" width="576" alt="Dandelion, breathing out: BLOW in big blue letters; seeds blowing away from the dandelion clock">
<img src="screenshots/front-3@8x.png" width="576" alt="Candles: BLOW in big blue letters; three candles blown out with wisps of smoke, two still burning">
<img src="screenshots/front-4@8x.png" width="576" alt="Volcano: AHHH in big blue letters; the volcano erupting, lava flying up and glowing streams running down its sides">
<img src="screenshots/front-5@8x.png" width="576" alt="Balloon: IN in big green letters; the red balloon half filled">
<img src="screenshots/front-6@8x.png" width="576" alt="The happy ending: You did it! 17 breaths, with the balloon floating away and a small one rising">
<img src="screenshots/front-7@8x.png" width="576" alt="The pictures: Dandelion, and Start in blue, beside a dandelion clock">
<img src="screenshots/back-1@8x.png" width="480" alt="Back display during a session: Dandelion, 2 min; Say: Blow the seeds away, slowly; Breath 1 of 17; the time left and a progress bar">
<img src="screenshots/back-2@8x.png" width="480" alt="Back display on the menu: Dandelion, what to say aloud, Gentle: in 3 s, out 4 s, 17 breaths, and this week's stars">
<img src="screenshots/back-3@8x.png" width="480" alt="Back display at the end: Well done! 17 breaths in 2 min, a star for today, and this week's stars">

The back display is for the grown-up: what to say aloud for the picture and the part of the breath ("Blow them out,
one by one"), how far along the session is, and a star for each day of the week with a session.

It needs no setup and no network: it talks only to the BUSY Bar itself (its clock and its settings). Huff and Puff
is a picture to breathe along with. It is not a medical device or a therapy and gives no health advice.

## How to use it

| Control | Pictures | During a session | At the end |
| --- | --- | --- | --- |
| Wheel turn | picks the picture | shows the breath count for a moment | back to the pictures |
| Start/Pause | begins, after "Ready" and 3, 2, 1 | pauses; again to go on; during the count, skips it | the same picture again |
| OK (press the wheel) | begins | shows the breath count for a moment | back to the pictures |
| Back | leaves the app | stops: the end screen if a breath was taken | back to the pictures |

- A press held a moment too long still counts as one press. Huff and Puff has no hold actions.
- The first launch shows three short tips, one control each, with a picture of that button. Each press moves on to
  the next tip and does nothing else; Back puts them away. With Show tips set to Always, they show at every launch.
- A session is a whole number of breaths and always ends at the end of a breath out. After a pause, "Ready" counts
  in again and the breath that was cut short starts over.
- A session earns the day's star when it runs to its end, or when Back stops it with half its breaths or more taken.
  The week's stars start fresh every Monday; nothing counts missed days.
- If the app is closed during a session (another app opened, or a BUSY session started), the breaths taken are
  counted the next time it opens.
- The end screen goes back to the pictures after two minutes untouched.
- On the front display, "Start" and the other control names are drawn in blue.

## The pictures

| Picture | Breath in | Breath out | Happy ending |
| --- | --- | --- | --- |
| Dandelion (IN, BLOW) | its seeds grow out one by one | the seeds blow away | a new clock grows; its seeds float up and turn into stars |
| Balloon (IN, OUT) | the balloon fills up | it shrinks, little puffs of air leave it | it floats away; three small balloons rise |
| Volcano (IN, AHHH) | it rumbles, its crater glowing brighter | it erupts: lava shoots up, glowing streams run down and cool | a burst of coloured sparks, then a golden fountain |
| Candles (IN, BLOW) | the candles light, left to right | they go out left to right, each with a wisp of smoke | they all light again; confetti falls |
| Pinwheel (IN, BLOW) | it stands still | air streams in and it spins, slowing to a stop | it spins up, throwing coloured sparks |
| Bubbles (IN, BLOW) | a soap film fills the wand | a bubble grows, floats off and pops | a stream of bubbles rises |

Every breath starts and ends on the same resting picture, so one breath flows into the next with no jump. A pause
settles the picture back to rest from wherever it was: the balloon lets its air out, lit candles go out, a spinning
pinwheel slows to a stop, a bubble pops, an eruption's lava cools.

The Volcano is for volcano breaths, which many families already do: a big breath in, then a loud sigh, "Ahhh", like a
volcano erupting.

## Settings

- **Minutes**: 1, 2 or 3. 2 to begin with.
- **Pace**: Gentle (in 3 s, out 4 s, to begin with), Slower (in 4 s, out 5 s) or Slowest (in 5 s, out 6 s, for older
  children or as a child gets used to it). The breath out is always the longer, and there are no holds.
- **Sounds**: a soft rising sound on each breath in, a falling one on each breath out, a tick on 3, 2, 1 and a short
  tune at the end. On to begin with.
- **Show tips**: Once (the tips show the first time the app opens) or Always. Once to begin with.

All four can be changed on the BUSY Bar itself (Apps, Huff and Puff, Setup) as well as in its web page. The app reads
them again every few seconds, so a change shows on the menu within five seconds; a session keeps the length and pace
it started with.

## How the motion works

The BUSY Bar's JavaScript can redraw the whole display only three or four times a second, so each picture is one
animation file that the firmware plays by itself at 25 frames a second. The file has a named section for every
moment the app can show: the menu's loop, a breath in and a breath out for each pace (`in3`, `out4`), a settle back
to rest from each eighth of a breath for a pause (`si3_4`, `so4_2`), and the happy ending with its loop. The app
starts the right section as each part of a breath begins, in the same request as the word IN or OUT, so the picture
and the word change together, and the picture is set to the app's clock again at every part, so the two cannot drift
apart.

Two things the firmware does shape the files:

- An animation that has played to its end ignores a new section, so every section that plays once ends with two
  seconds of its last frame: it is still playing when the app names the next one.
- Each section starts on the frame the one before it ended on, which is why every breath starts and ends on the
  resting picture.

## How it is built

`src/main.ts` is the app's shell: it holds the state (the screen it is on, the saved data, a few timers), decides
what each control does on each screen, saves, and says when to draw. It is the one part without unit tests; it is
checked by running the app in the emulator. Everything else is a small module with one job:

| Module | Its one job |
| --- | --- |
| `src/main.ts` | wires the parts together: controls to actions, what to save, when to draw |
| `src/runner.ts` | runs a session: its whole-second clock, the sounds, pause and resume, the breath count |
| `src/session.ts` | the rules of a session as pure functions: when the breaths start, what "Ready" shows, breaths taken, the end |
| `src/pace.ts` | the three paces, the session lengths, and where a second falls in a breath (pure) |
| `src/pictures.ts` | the six pictures, their words, the lines for the grown-up, and which section of a picture's file plays when (pure) |
| `src/input.ts` | what a control is: a turn of the wheel, or a press of OK, Start or Back, short or held (pure) |
| `src/hints.ts` | the tips: one card per press, a wheel turn counted once, Back to put them away, and their timing |
| `src/buttons.ts` | pictures of the BUSY Bar's buttons for the tips, and control names in blue on the front display |
| `src/front.ts`, `src/back.ts` | the two displays, as lists of elements built from the state |
| `src/elements.ts` | the palette and the few kinds of element both displays use |
| `src/store.ts` | the saved picture, the week's stars and the totals, and a running session's breaths, read back with care |
| `src/config.ts`, `src/watcher.ts` | the four settings as values (pure), and reading them again every few seconds |
| `src/screen.ts` | sends frames: one request in flight, only the elements that changed; old elements leave in the same request as the new screen (moved off the display, then cleared), and a refused clear or draw never stops the app |
| `src/skew.ts` | measures the gap between the app's clock and the BUSY Bar's own, so the back display's clock ticks with the breaths |
| `src/timer.ts` | `createTimer()`, the one timer every part uses: it forgets itself as it fires, because the BUSY Bar logs an error when a fired timer is cleared |
| `src/cues.ts`, `src/sound.ts` | which sound goes with each part of a breath, and the player |

## Tests

The rules have unit tests that run on Node 24 alone, with no BUSY Bar and nothing to install beyond the project's
dependencies:

```sh
npm test
```

Besides the rules (the parts of a breath, the "Ready" count, whole-second starts, breaths taken, the week's stars,
saved data that is damaged or out of date, what each control means, the tips, skipping "Ready"), they check that the
app and its tools agree: every section the app can name is in every picture's animation file, every pace's lengths
are drawn by `tools/make_art.py`, and each sound lasts as long as the app thinks it does. They also measure every text
the two displays can show in the BUSY Bar's own letter widths, check that control names are blue and every help line
is in the shared format, and run the screen helper against a stand-in bar that refuses to clear or draw.

Huff and Puff is emulator-tested on BUSY Bar firmware 1.5.1 and 1.4.1 (the BUSY Bar emulator), not on a physical
BUSY Bar. It asks for a 160 KiB heap; its peak in the emulator is about 115 KiB.

## Art and sounds

Everything on the displays and every sound is made by the scripts in `tools/`, from code:

```sh
python3 tools/make_art.py --sheets notes/sheets   # every .anim in src/animations, and enlarged strips to look at
python3 tools/make_sounds.py                      # every .snd in src/sounds
python3 tools/make_icon.py                        # the two app icons (a dandelion clock), into src/appmeta
```

`make_art.py` draws the pictures with the code in `tools/art` (`draw.py` for the canvas and shapes, `pictures.py`
for the six pictures). It needs Pillow (`tools/requirements.txt`) and the BUSY Bar firmware's animation encoder
(`scripts/seq2anim.py` of [busybar-firmware](https://github.com/busy-app/busybar-firmware)): point
`BUSY_FIRMWARE_SCRIPTS` at that folder. `make_sounds.py` needs only Python; a `.snd` file is raw 16-bit mono samples
at 44100 a second, so the sounds are computed outright and scaled to set loudness levels. All three scripts give the
same files every time they run.

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel Font,
© 2021 TakWolf, © 2024-2026 Flipper FZCO).

## Development

The app is TypeScript for the BUSY Bar's JavaScript runtime. With Node 24 and the project's dependencies
(`npm install`):

```sh
npm run typecheck     # strict TypeScript
npm test              # the rules, on Node
npm run build         # builds dist/io.github.deepshift-dev.huffpuff.tgz
npm run app:install   # installs it on a BUSY Bar connected over USB
npm run app:run       # starts it
```

## Support

Questions, bugs and ideas are welcome: open an issue in this repository on GitHub
(https://github.com/DeepShift-Dev/busybar-huff-and-puff/issues).

## License

MIT.
