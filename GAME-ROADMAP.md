# Theo Games — Roadmap (IB PYP-aligned)

Theo is 3.5 (as of December 2026) and is being prepared for the IB Primary Years
Programme (PYP) at the International School of Kungsholmen (https://iskh.se/primary-years-pyp),
entry around age 5. PYP is inquiry-based, play-led and taught fully in English. New games
should build curiosity, English, self-management, social skills and care. They should not drill
academics: the arcade already covers counting, sums, shapes and letters.

## Theo's interests (use them as the hook)

Theo loves **space, rockets and experiments**, and (since December 2026) **rescue puppies with gear**. Use our own characters for that: Biscuit and his team. Wherever it fits, set a game in space, use
rockets, astronauts or planets as characters, and frame activities as experiments: **guess →
try → see what happens → "Why do you think that happened?"**. The PYP content (feelings,
routines, caring for things, English) stays the same; space is the setting that makes him
want to play. Each game should end by pointing him to a real experiment or something to see
(for example, find the Moon tonight, or launch a balloon "rocket" on a string).

## Design rules for new games

- **No fail states, no timers, no scores.** Guess, try, observe, try again.
- **Short sessions (5–10 min)** that end with an off-screen prompt ("Let's find something that floats in the bath!").
- **Spoken English throughout** via `tts-proxy`. Name objects, actions and feelings out loud. Russian is an optional second voice.
- **Built for co-play:** the game asks open questions out loud ("What do you think will happen?") for the parent to talk through.
- **Toddler controls:** big click targets, mouse or arrows only.
- **Light on the GPU:** must run well on the 2014 Mac mini (Intel Iris 5100).
- One self-contained HTML file per game, linked from `index.html`.
- **In-game parent guide:** every new game has a small 👪 button in a corner that opens a parent card. The card holds that game's notes from the "Parent guide" section below: Goal, Say, Focus, Keep him going, Then off-screen. The card pauses the game, it is text only (not narrated, so Theo isn't distracted), and it closes with one click. Keep it short enough to read in under a minute.

## Tech stack

Same stack as the existing arcade. No framework and no build step.

| Part | What to use | Reference in the repo |
|---|---|---|
| Game | One self-contained `.html` file, plain JS, linked from `index.html` | every game |
| Calm click/drag games | 2D `<canvas>` (+ HTML for buttons/cards) | `count-game.html`, `shape-match.html` |
| "Wow" 3D games | Three.js 0.170 via CDN import map | `gap-jumper.html` |
| Voice | `tts-proxy/` (Node + Express → ElevenLabs). Each line is saved on the server (`CACHE_DIR`, a Coolify persistent volume) so it costs credits only once, and again in the browser's IndexedDB; falls back to `speechSynthesis`. Games use it only through `speak.js` | `speak.js` |
| Sound / music | Web Audio oscillators and noise in the page (`synth-music.js` / `synth-catch.js` are Node scripts that render `music.mp3` / `catch.mp3`) | `rocket-lab.html`, `count-game.html` |
| Saved progress | `localStorage` (namespaced, e.g. `garden.state`) | `gap-jumper.html`, `key-hunt.html` |
| Hosting | Static site on Coolify, deployed by GitHub Actions on push to master; the voice proxy deploys separately | `.github/workflows/` |

**2D or 3D per game**
- **2D canvas:** Feelings Faces, Sink or Float, Gravity Drop, Astronaut's Day, Star Pictures, Space Station Garden, Space Junk Clean-up, Mission Control, Kitchen Lab, and the theme games 1–16.
- **Three.js 3D**, where the spectacle is the hook: Rocket Lab (the launch), Planet Hop, Little Spooky, Snow Rescue, Day & Night (a spinning Earth).

**Lessons from Gap Jumper (Mac mini, Intel Iris 5100)**
- Copy its **LOW / MEDIUM / HIGH quality presets** (pixel ratio, shadow-map size, post-processing on or off, particle counts), saved in `localStorage`. Keep its hidden FPS counter for tuning. Default to LOW and check for a steady 60 fps on the Mac mini.
- **Never use `backdrop-filter`** over a canvas, because it's very slow on this GPU. The 👪 parent card must be a solid or plainly semi-transparent panel.
- Keep shadows simple or baked. Use a few big shapes rather than lots of small meshes.

**Planned shared code**
- **`speak.js`** (built with Rocket Lab): `Speak.speak(text, {lang})`, `Speak.stop()`, `Speak.audio()`. It wraps the TTS proxy, the shared IndexedDB cache, the `speechSynthesis` fallback and EN/RU/SV, and it queues speech until the first click. Every game that speaks uses it: the older ones (Add, Count, Key Hunt, both Rocket games, Shape Match) were moved over in December 2026. Their `getAudio()` now returns `Speak.audio()`, so sound effects and voice share one AudioContext.
- **`parent-card.js`** (built with Rocket Lab): `ParentCard.mount({container, title, goal, say, focus, keepGoing, offScreen, words, actions, onOpen, onClose})` renders the 👪 button and card. `actions: [{label, run}]` (optional) adds grown-up buttons, such as Cube Buddy's preview. Use `onOpen` / `onClose` to pause and resume the game.
- **Testing tip:** the browser preview pane runs pages at a few fps when it isn't on screen. Rocket Lab exposes `__rl.step(seconds)` to advance the game deterministically from the console.

## Already built

Skills and drill games: Count With Me, Add It Up, Match the Rocket, Build a Rocket, Build Starship,
Find the Key, Apple Road, Duck Catcher, Plate Catch, Trophy Run (+ Kart), Gap Jumper.

Roadmap games: **Rocket Lab** (`rocket-lab.html`, December 2026), **Planet Hop** (`planet-hop.html`, December 2026), **Feelings Faces** (`feelings-faces.html`, December 2026), **Space Station Garden** (`space-garden.html`, December 2026), **Moon Truck Rally** (`moon-truck-rally.html`, December 2026).

Off-list request: **Little Spooky** (`little-spooky.html`, December 2026), a feelings + friendship game (see its parent card below). **Biscuit's Snow Rescue** (`snow-rescue.html`, December 2026), a listening + cooking + rescue-gear game. **Cube Buddy** (`cube-buddy.html`, December 2026), a step-by-step guide to solving a real 3x3 cube.

## Space & experiments games (top priority, built on Theo's interests)

- **A. Rocket Lab** ✅ *built*: build a rocket from parts (number of stages, number of engines, fins, colour), guess how high it will go, then launch. Change one part and launch again. A fair-test experiment in toddler form. *How the World Works.* (The existing `rocket-game.html` is shape matching. This one is about cause and effect.)
- **B. Planet Hop** ✅ *built*: fly a rocket to the Moon, Mars, Jupiter and the Sun's neighbours. On each planet: "What is it like here? Hot or cold? Can we jump high?" Jumping changes with gravity. *Where We Are in Place and Time / How the World Works.*
- **C. Gravity Drop**: drop a feather, a ball and a hammer on Earth, then on the Moon. Predict first, then watch. *How the World Works.*
- **D. Day & Night**: spin the Earth and see the sun rise and set over home in Stockholm and over another child's house far away. *Where We Are in Place and Time.*
- **E. Astronaut's Day**: a day on the space station. Put on the suit, eat floating food, exercise, sleep strapped in, tidy up so things don't float away. Sequencing and routines. *How We Organise Ourselves / Who We Are.*
- **F. Space Station Garden** ✅ *built*: grow a plant on the space station with water, light and care. Once the day's needs are met, night falls and the next day starts on its own (no waiting for a real day). Fully grown, the plant flies off into space on a rocket. Progress persists between sessions. *Sharing the Planet.* (A space version of Grow a Garden.)
- **G. Star Pictures**: join stars to make your own constellation, name it, and hear a short story about it. *How We Express Ourselves.*
- **H. Space Junk Clean-up**: steer a small ship to collect junk around Earth and sort it for recycling. *Sharing the Planet.*
- **I. Mission Control**: a two-player game for parent and Theo. One does the countdown and checklist ("Fuel? Check!"), the other flies, then they swap. Teaches turn-taking and teamwork. *Social / How We Organise Ourselves.*
- **J. Kitchen Lab**: real-world experiments shown on screen (balloon rocket, baking-soda volcano, ice melting). Predict on screen, then **do it for real** together. The off-screen part is the main event.

## More proposed games, by PYP transdisciplinary theme

Give these a space flavour where it fits. For example, the Feelings Faces characters can be astronauts and aliens, Pack My Bag can be "pack for the Moon", and Sink or Float can be run as a lab experiment.

### How the World Works
1. **Sink or Float**: drag objects into a tub. Before each drop, ask "Will it float or sink?" (a 🤔 guess button), then show the result. Predict → test → notice.
2. **Mix the Colours**: pour paint pots together and add each new colour he finds to a palette.
3. **Ramp Lab**: tilt a ramp and roll a ball, car or block down it. Which goes farthest? Reuses the arcade's car art.
4. **Weather Window**: pick sun, rain, snow or wind and watch a garden change. Ends with "What's the weather outside today?"

### Who We Are
5. **Feelings Faces** ✅ *built*: a character has a small problem. Pick the face that shows the feeling, then pick what helps (a hug, deep breaths, asking for help).
6. **Build Me**: dress a character for the weather or activity (practises dressing / self-management).

### How We Express Ourselves
7. **Story Stage**: pick a character, a place and an object, and the game narrates a three-scene story. Swap one piece and the story changes.
8. **Music Blocks**: stack blocks that each play a note or animal sound, then press play (reuse `synth-music.js`).

### Where We Are in Place and Time
9. **My Day**: put routine picture cards in order, then hear them narrated with "first / then / after".
10. **Seasons Tree**: one tree that moves through the four seasons. Click the animals and things that belong in each.

### How We Organise Ourselves
11. **Tidy Up Town**: sort toys, clothes and dishes to their places, and a town character says thank you.
12. **Pack My Bag**: "Beach / school / snow: what do we need?" Drag items into a backpack (school readiness).

### Sharing the Planet
13. **Grow a Garden**: plant, water and give sun. Growth persists across sessions (localStorage) and bees arrive. Pair with a real plant.
14. **Feed the Birds**: different foods bring different birds. "Who came today?"
15. **Recycling Sort**: sort waste into the Swedish categories (paper, plastic, glass, food).

### Social
16. **Two-Player Build**: parent and Theo take turns on one screen building a tower or bridge, with spoken turn prompts.

## Build order

1. ~~**Rocket Lab**~~ ✅ built. Stages (1–3) + engines (1–3) set the height; no fins = lower and wobbly; colour never matters (the hidden lesson). A Moon rocket loops around the Moon before the parachute brings it home.
2. ~~**Planet Hop**~~ ✅ built. Earth first (sets the green Earth-jump mark on a pole), then the Moon, Mars, Jupiter and Saturn. Every jump uses the same push, so height = 1 / gravity: Moon ≈ 6×, Mars ≈ 2.6×, Jupiter ≈ 0.4×, Saturn about the same as Earth (the surprise). Jupiter and Saturn have no ground, so the astronaut stands on a floating platform. Each place has a spoken description, a guess (higher / same / lower), a 🌡️ hot-or-cold button, and a passport stamp. Coming home after 3+ planets ends with the "Moon jumps in the living room" prompt. `__ph.step(seconds)` and `__ph.hush()` help testing.
3. ~~**Feelings Faces**~~ ✅ built (2D canvas). Five space friends on a station, in a new random order each session: Mia (sad: her ice cream floats away), Zib the alien (angry: Bop bumps his block tower), Leo (scared: BANG, the lights go out), Pip the alien (surprised: a comet whooshes past) and Ava (frustrated: her boot won't go on). Each one: the problem happens → "How does X feel?" (three face buttons drawn from the same character) → the game circles the clues (eyebrows, eyes, mouth, tear, red face) whichever face he picked; a different pick gets "Hmm, let's look closely… I think X feels sad" → "Can you make a sad face too?" (4 s pause) → "What could help?" (three choices, every one works: hug, deep breaths with a growing balloon ring, ask for help, use words, turn on a light, try another way…) → the face goes calm, then happy → a reflection question ("When do you feel sad?") → a Next button, so the parent sets the pace. Some helps fix the problem, some don't (the hug doesn't bring Mia's ice cream back, but she still feels better). Captain Nova is the grown-up helper. It ends with all five friends together and the mirror prompt. English only. Click a friend to make them giggle. `__ff.step(seconds)`, `__ff.fast(true)`, `__ff.pick(i)` and `__ff.state()` help testing.

**Little Spooky** ✅ *built (off-list request)*. A little ghost who feels lonely floats up on its own; Theo steers left / right (mouse, touch or arrows) to catch stars. Stars come three at a time with only a small pull, so he steers to them himself; the pull grows after about 8 seconds without a catch (≈2 s per star when steering, ≈7 s hands-off). Missed stars float away and come round again. Every 10 stars (the star jar at the top, counted out loud) fly into a constellation that becomes a **star friend**: a heart (garden), a rocket (clouds, with an owl), and a ghost (space, with a rocket fly-by). Before each one the game asks "What do you think it is?" and "How does Spooky feel now?", and Spooky's face changes: lonely (sad brows, frown, droopy arms) → small smile → happy → beaming. It ends at the Moon with "look for the Moon and stars tonight, and who is your friend? Give them a hug or draw them a picture". English only (decided December 2026). A BOO! button (Space / B) makes Spooky spin and say "Boo!", which is just for fun. `__sp.step(seconds)`, `__sp.start()`, `__sp.aim(x)` and `__sp.hush()` help testing.
4. **Sink or Float** / **Gravity Drop**: more experiments. *Skipped for now (December 2026); Space Station Garden was built first.*
5. ~~**Space Station Garden**~~ ✅ built (2D canvas, designed in a grilling session, December 2026). One plant at a time in a see-through space pot (roots visible) with a face on its base; Captain Nova is the garden keeper and Theo is the "gardener astronaut". **Days roll on by themselves:** once the day's needs are met, the Sun sets behind the Earth in the window (warm light, then night with the Moon, stars and city lights, a lullaby), the plant grows one stage overnight and a pink sunrise starts the next day. No waiting for a real calendar day. A **week bar** at the top shows the weekday names (today's chip is spelled out; tap a day to hear it), and each morning Nova asks "What day is it today?" (any answer is fine). 7 stages (seed → roots → sprout → first leaves → bigger → flower → fruit). **Needs as clues:** each day 2–3 needs from water (droopy leaves, dry soil; always), light (pale leaves, lamp off), tidy (crumbs and dead leaves floating), sing (lonely pot face) and plant food (rumbling tummy, on stages 2 and 4). Nova asks "What does it need today?"; all five tools are always shown and one tap does the job. A job it didn't need still does something nice, then Nova points at the real clue; too much water gives "Glug! I'm full!" and bubbles to pop. Hints after 16 s idle. Singing plays our own Web Audio tune with the words in the bubble (no TTS singing). **Never dies.** Planting ceremony, from the very first plant: pick what to grow from all 9 plants, then soil → seed → water → pick one of 4 names. **Fully grown:** the fruit is drawn to look real (glossy tomatoes with a green calyx, seeded strawberries, bumpy bean pods, a sunflower seed spiral, a hand of bananas over a purple banana flower, striped cucumbers on a vine, pink cactus fruit, red apples on a little apple tree), a rocket lands next to the pot, the plant hops in, "Three, two, one, blast off!", and the camera follows the rocket up through the roof until it shrinks away into space. The photo strip goes to the 📒 My Garden album, then he picks the next plant: bean, sunflower, tomato, strawberry, lettuce, cactus, banana, cucumber or apple. Saved in `localStorage` (`garden.state`, save format v2) on this browser only. The 👪 card has a hidden "Start the garden again" button. **Exceptions to the design rules (parent's choice):** there are no experiment / guess moments, and there's no link to a real bean. `__sg.step(s)`, `__sg.fast(true)`, `__sg.tool(name)`, `__sg.press()`, `__sg.choose(i)` and `__sg.state()` help testing.
6. ~~**Moon Truck Rally**~~ ✅ built (Three.js, designed in a grilling session, December 2026, from a monster-truck potty chart Theo has). A 3D board game: 25 coloured stops snake down a Moon hill from START to a "YOU DID IT!" tyre, like the paper chart. Captain Nova drives a monster truck; Theo taps a big dice (a normal 1–6 dice, thrown in 3D) and the truck hops that many stops while everyone counts. **Problem-solving is the focus:** 7 problem stops per run (icons on the stops, so he sees them coming), picked from 11: big rock, crater, steep hill, flat tyre, empty fuel, dusty windscreen, wobbly wheel, dark tunnel, meteor shower, dust storm, and a little alien whose rover is stuck. Reaching or passing one stops the truck; the camera swoops into a close-up and Nova asks "What should we do?" with 3 tool buttons. Any tool is tried and shown: a wrong one does something funny (the horn beeps at a rock, sunglasses make the tunnel darker, an apple for the fuel tank) and Nova gives a clue; the right one solves it, then "Why did that work?" (a pause for the answer). **Every 5 stops:** confetti and pick an upgrade (big wheels, lights, flame paint, flag, rocket booster; then paint colours), kept between runs in `localStorage` (`mtr.truck`). Big wheels, lights and the booster add a second right answer (gold button) to the rock, tunnel, crater and hill. **Finish:** tap 🚀 Jump to leap a giant crater onto the finish pad, then "You did it!", "What was your favourite problem?" and the toy-car ramp experiment. One run is about 7–10 minutes. **Language:** English by default; the language button in the top bar cycles 🇬🇧 EN → 🇷🇺 RU → 🇸🇪 SV and switches everything Theo sees and hears (saved in `localStorage` `mtr.lang`); the 👪 parent card stays in English. Exceptions to the design rules: none. `__mt.step(s)`, `__mt.fast(true)`, `__mt.roll()`, `__mt.choose(i)`, `__mt.press()`, `__mt.state()` and `__mt.only = 'tunnel'` help testing.

**Biscuit's Snow Rescue** ✅ *built (off-list request)*. Three.js. It began as an "Alien Café" idea and became a rescue-puppy game because Theo loves puppies with gear. The puppies are our own characters, built in `makePup()`: Biscuit (blue, white eye patches, orange-trimmed bobble hat, gear backpack) drives and uses the gear. A snowstorm has cut off the village. Each run visits 3 of the 5 other pups (Waffles, Pepper, Plum, Mochi, Maple). For each one: **(1) listen and cook** in the truck's kitchen, one step at a time (soup, pancakes or cocoa → size → colour → topping). Orders grow: 2 details, then 3, then 4. The 👂 button repeats the order. Biscuit tastes the dish; a mix-up does something silly (he turns that colour, hiccups bubbles, sneezes, grows or shrinks), the pup repeats the order and Theo changes only that part; a second miss makes the right button glow. **(2) Drive:** mouse or arrows steer and plough snow piles for fun; the truck can't crash or miss a stop. **(3) Gear:** 3 of 5 obstacles per run (snow heap, ice, dark lane, fallen tree, stuck sledge) and 5 gears (snow blower, warm heater, torch, grabber arm, strong rope). Some obstacles have two right answers; a wrong gear does something funny, then a clue. Then "Why did that work?". **(4) Deliver:** the pup warms up, the house lights come on, "How does Waffles feel now?". It goes from day to night and ends with a party in the square: count five houses as they light up, then the ice-cube experiment. No scores or timers. **Language:** English by default; the button in the top bar switches 🇬🇧 EN ↔ 🇷🇺 RU for everything Theo sees and hears (saved in `localStorage` `sr.lang`); the 👪 parent card stays in English. Russian adjectives agree with the dish (`RU_ADJ`, `RU_DISH`), and in Russian the pups are Бисквит, Вафлик, Перчик, Сливка, Мотя and Клёник. `__sr.step(s)`, `__sr.fast(true)`, `__sr.begin()`, `__sr.choose(value or index)`, `__sr.state()` and `__sr.only = 'tree'` help testing.

**Cube Buddy** ✅ *built (off-list request, planned in a grilling session, December 2026)*. Three.js. Cubby (a cube with a head) shows how to solve a **real 3x3 cube** one quarter turn at a time, and Theo copies each turn. The computer works out the turns (`cube-solver.js`), so there is nothing to memorise. Every turn is "Find the red middle. Turn it like me!": he looks straight at that side, so how he holds the cube doesn't matter. **Eight stages, one trick each:** flower → white cross → white side → middle row → yellow cross → yellow side → last corners → last pieces. The solver only uses that stage's trick (or its mirror), so it can be explained first. **Before each stage, a lesson:** the goal, how the trick works, Cubby looping it on a cube with everything unimportant greyed out, and an optional video (official Rubik's channel, same stage and trick; loaded from youtube-nocookie only when clicked, closes itself at the end, English with Swedish captions). The first lesson is the plan for the whole cube. **During the turns** the piece being brought home glows, and a side panel shows the aim, how many pieces are home, and each turn of the trick; 💡 brings the lesson back. Each stage ends with a dance, confetti and a brighter Cubby (fireworks at the end). A whole cube takes about 95 quarter turns, so his place is saved after every turn (`localStorage` `cb.state`) and he can stop after any stage. **Starting:** show the cube to the webcam, or a grown-up clicks the colours in (impossible cubes are explained), or Practise (mix a finished cube with 1, 2, 3… turns and fix it). A grown-up can go through everything on screen first: 👪 → "Preview without a cube" (never touches the saved cube). **Mistakes:** every 8 turns and after each stage it asks "Does your cube look like mine?"; Oops goes back a turn; holding Reset for a second offers "Show me your cube again" (scan), "Change the colours" (click) or "New cube". The done button only works once he has seen the turn. **Language:** 🇬🇧 EN → 🇷🇺 RU → 🇸🇪 SV (`cb.lang`). **Exceptions to the design rules:** longer than one session, and it gives instructions instead of open questions. **Webcam** (`cube-scan.js`, designed in a second grilling session): he shows the six sides in any order, any way up, inside a square on a mirrored picture; a side is taken by itself when held still for 0.8 s (or with 📸 / Space). Colours are compared with the cube's own six middles, each colour must appear nine times, and the six sides are fitted together by trying every way to turn them, so no "white on top" rules. Then Cubby turns round: "Does your cube look like mine?" If nothing fits he asks for the one doubtful side again. The camera is only for reading the cube (start, and "Show me your cube again" when it no longer matches), not for checking turns: that was considered and dropped. It is on only while scanning, and no picture is saved or sent. Clicking the colours in stays as the backup. `?test` in the address shows what the camera reads. `node scripts/test-cube-solver.js` tests the solver and `node scripts/test-cube-scan.js` the colour reading; `__cb.go(5)`, `__cb.step(s)`, `__cb.load(state)`, `__cb.lesson(stage)`, `__cb.practise(n)` and `__cb.state()` help testing.

Then pick from the rest based on what Theo gravitates to. Suggested next (December 2026): **Mission Control** or **Star Pictures**, because "How We Organise Ourselves" and "How We Express Ourselves" have no roadmap game yet.

---

# Parent guide: how to play together

The game is only the prop. The learning happens in the conversation around it. PYP teachers
call this "guided inquiry": the adult wonders alongside the child, asks rather than tells, and
lets the child do the thinking.

## The core habits (every game)

1. **Sit beside him, not behind him.** He holds the mouse and you don't take it over. If he's stuck, point or ask, don't click.
2. **Ask before showing.** Before something happens, ask "What do you think will happen?" Accept any answer: "Interesting! Let's find out."
3. **Wait 5 seconds.** After a question, count to five in your head. Three-year-olds need time to put thoughts into words. Silence is fine.
4. **Describe, don't judge.** Say "You put three fins on, and it went really high!" rather than "Good job!". Describing what he did builds thinking; praise mostly builds a need for approval. Praise the effort and the idea: "You tried a different way!"
5. **Wrong guesses are the fun part.** "You thought it would sink and it floated! Surprising! Why do you think it floated?" Treat surprise as exciting, never as a mistake.
6. **Echo and extend his English.** He says "Rocket go up!" and you say "Yes, the rocket is going **up, up, up**, so fast!" Repeat his words in a fuller sentence and add one new word. Don't correct him directly.
7. **Use the PYP question words:** *What is it like? How does it work? Why? What changed? How is it connected? How do we know?* Pick one or two per session, not all of them.
8. **Follow his lead.** If he wants to launch the same rocket 15 times, that's his experiment. Let him repeat. Repetition is how small children test ideas.
9. **Name feelings, his and the game's.** "You look excited!" "Hmm, you look a bit frustrated. Want to try a different part?"
10. **Stop while it's still fun.** Finish on a high point ("One more launch, then we go find the Moon!"), not when he's tired or melting down.

## Keeping him engaged

- **Signs he's engaged:** talking, pointing, asking "why?", wanting "again!", making up stories. Leave him to it and just accompany.
- **Signs he's drifting:** random clicking, looking away, whining, going silent. Try, in this order:
  1. **A new challenge:** "Can you make it go even higher?" "Can you find the planet that's red?"
  2. **Role play:** "You're the astronaut and I'm Mission Control. Astronaut Theo, what do you see?"
  3. **Get the body moving:** do the countdown with your arms, jump like on the Moon, wobble like a rocket.
  4. **Swap roles:** let him ask *you* "What do you think will happen?" and get it wrong on purpose.
  5. **End and go off-screen:** do the "Then off-screen" activity. That counts as success, not giving up.
- **Session length:** 5–10 minutes, at most twice a day. Use a visual end: "When the rocket lands on the Moon, we stop." That works better than a timer.
- **Same game for days in a row is good.** Familiarity lets him go deeper. Add variety through your questions, not by switching games.

## Language tips (English-medium school)

- Speak English during the game even if you use another language at home, so the game becomes an "English zone". If he answers in Russian or Swedish, recast it in English without asking him to repeat: "Ракета! Yes, the rocket!"
- Each game has a few **target words** (below). Use them a lot and act them out, without quizzing him.
- Narrate your own thinking aloud: "Hmm, I wonder… maybe the big one is heavier… let's see." This models how an inquirer thinks.

## Notice and note (light documentation)

Keep a "wonder notebook" or a note on your phone. Write down his questions and surprising ideas
in his own words ("Why the Moon follows our car?"). These are his inquiry seeds. Bring them back
later, either in a game or a real experiment. At the end of the week, read a few back to him:
"Remember when you wondered…?" That's the PYP "reflective" habit.

---

# Per-game parent cards

The format is fixed: **Goal** (what it builds), **Say** (questions to ask), **Focus** (where to
direct his attention), **Keep him going** (ways to extend or re-engage), **Then off-screen**
(a real-life follow-up) and **Words** (English target vocabulary). Every new game must ship with
its card in the 👪 panel.

### A. Rocket Lab
- **Goal:** cause and effect and a first "fair test": change one thing and see what happens.
- **Say:** "Which part will make it go highest?" · "What did you change?" · "Why do you think it went higher this time?" · "What if we take the fins off?"
- **Focus:** the *one* part he changed and the *height* it reached. Point at the height marker and compare: "Last time here, now here!"
- **Keep him going:** "Can you build the rocket that goes to the Moon?" · Let him build a "silly" rocket on purpose and predict the result · You build one, he builds one, then compare.
- **Then off-screen:** a balloon rocket on a string across the room. Big balloon vs small balloon, which goes farther?
- **Words:** stage, engine, fins, nose, launch, countdown, higher / lower, heavy / light.

### B. Planet Hop
- **Goal:** describing places, comparing them, and the idea that places are different from home.
- **Say:** "What is it like here?" · "Is it hot or cold?" · "What colour is it?" · "Could we live here? Why not?" · "Which planet is your favourite? Why?"
- **Focus:** one feature per planet (colour, temperature, how high he jumps). Compare to home: "On Earth we jump this high, on the Moon… whoa!"
- **Keep him going:** "Pack" an imaginary bag for each planet · Make up a creature that could live there · Give him a mission: "Find the planet with rings!"
- **Then off-screen:** jump on Earth, then do slow "Moon jumps" in the living room. Look for the Moon (and maybe Venus) in the evening sky.
- **Words:** planet, Moon, Mars, Jupiter, rings, hot, cold, far, near, gravity, jump.

### C. Gravity Drop
- **Goal:** predicting, observing and noticing that results can surprise us.
- **Say:** "Which one will land first?" · "Is it the same on the Moon?" · "Why do you think the feather is slow on Earth?"
- **Focus:** the moment things hit the ground. Make it dramatic: "Ready… watch… now!"
- **Keep him going:** let him choose what to drop next · Slow-motion replay · "Can you guess before I do?"
- **Then off-screen:** drop a feather, a ball and a crumpled vs flat paper sheet from the sofa. Same height, which lands first?
- **Words:** fall, drop, fast, slow, first, last, heavy, light, air.

### D. Day & Night
- **Goal:** where we are in place and time, other people and other places.
- **Say:** "Where is our home?" · "Is it day or night for us now?" · "What is the child on the other side doing?" · "Why does it get dark?"
- **Focus:** the sun's light and our house. Keep his finger on "home" as the Earth turns.
- **Keep him going:** let him spin the Earth himself · "Make it bedtime in Stockholm!" · Imagine the other child's breakfast.
- **Then off-screen:** use a torch and an orange in a dark room, with a sticker for "home". Turn the orange slowly.
- **Words:** day, night, morning, evening, sun, spin, turn, light, dark, far away.

### E. Astronaut's Day
- **Goal:** routines and sequencing, plus self-care (dressing, eating, tidying).
- **Say:** "What does the astronaut do first?" · "What comes next?" · "Why do they strap in to sleep?" · "What do *you* do after breakfast?"
- **Focus:** the order of steps, using "first, then, after, last".
- **Keep him going:** compare each step to his own day · Let him mix the order on purpose and laugh at "brushing teeth before waking up!"
- **Then off-screen:** use the astronaut routine for real. Get dressed like an astronaut, then tidy toys "so they don't float away".
- **Words:** first, then, next, last, wake up, get dressed, space suit, float, tidy up.

### F. Space Station Garden
- **Goal:** care, responsibility, patience, and what living things need.
- **Say:** "What does the plant need today?" · "How is it changing?" · "What happens if we forget to water it?"
- **Focus:** the change since last time. Open with "Let's see what happened while we were away!"
- **Keep him going:** give the plant a name · Take a "photo" (screenshot) each visit and compare them · He's the "gardener astronaut" in charge.
- **Then off-screen:** water a real plant at home together: "Is there a plant that's thirsty too?" (As built, the game has no link to a real bean; growing one alongside is still a nice extra.)
- **Words:** seed, soil, root, leaf, flower, water, light, grow, need, care, every day.

### G. Star Pictures
- **Goal:** creativity, storytelling and expressing ideas.
- **Say:** "What does your star picture look like?" · "What's its name?" · "What happens in its story?" · "How does it feel?"
- **Focus:** *his* idea. Don't suggest shapes unless he asks. Write down the name and story he tells.
- **Keep him going:** you make one too, then trade stories · Add a second character to his story · Turn it into a bedtime story.
- **Then off-screen:** stick glow-in-the-dark stars or draw dots on paper and join them. On a clear night, look for the Big Dipper.
- **Words:** star, sky, shape, line, story, name, imagine, bright.

### H. Space Junk Clean-up
- **Goal:** responsibility for shared spaces (Sharing the Planet) and sorting.
- **Say:** "Why is junk a problem in space?" · "Where does this one go?" · "Who keeps our home clean?"
- **Focus:** the *why*, so space stays safe for other rockets, rather than just the collecting.
- **Keep him going:** "Can we make space all clean?" · Count the collected pieces together · He decides which bin each piece goes in and explains why.
- **Then off-screen:** sort the real recycling at home together (paper, plastic, glass, food).
- **Words:** junk, rubbish, clean, sort, paper, plastic, glass, recycle, take care.

### I. Mission Control (two players)
- **Goal:** turn-taking, listening, teamwork and following steps.
- **Say:** "Mission Control, is the fuel ready?" · "Whose turn is it?" · "What do we check next?" · "We did it together!"
- **Focus:** waiting for his turn and listening to the other player. Make the waiting part fun (counting down, saying "check!").
- **Keep him going:** swap roles every round · Use big voices and salutes · Let him invent a new checklist item.
- **Then off-screen:** a cardboard-box rocket. One person does the countdown, the other "flies".
- **Words:** turn, wait, ready, check, together, team, listen, countdown, blast off.

### J. Kitchen Lab
- **Goal:** real experiments: predict, try, observe, explain.
- **Say:** "What do you think will happen?" · "What do you see / hear / smell?" · "Why did it fizz?" · "What could we change?"
- **Focus:** observing with his senses. On screen it's only the prediction; the real experiment is the point.
- **Keep him going:** let him do every safe step himself (pouring, stirring) · Repeat it with one change (more vinegar?).
- **Then off-screen:** *this is the activity.* Baking-soda volcano, ice melting in warm vs cold water, a balloon rocket.
- **Words:** mix, pour, fizz, bubble, melt, warm, cold, change, experiment.

### Little Spooky
- **Goal:** naming feelings (lonely, a bit better, happy), what friends do for us, counting to ten out loud, and seeing pictures in the stars.
- **Say:** "How does Spooky feel? How do you know?" · "Let's count the stars together!" · "What picture are the stars making?" · "When do you feel lonely? What helps?" · "Who are your friends?"
- **Focus:** Spooky's face. It starts lonely (sad eyebrows, a little frown, droopy arms) and ends with a big smile and a bright glow. Count each star out loud with the game.
- **Keep him going:** guess the star picture before Spooky says it · press BOO! together and say "Boo!" in your biggest (or smallest) voice · make Spooky's lonely face and happy face in a mirror · missed a star? It comes round again, so no hurry.
- **Then off-screen:** tonight, look for the Moon and stars together. Then talk about his friends: give one a hug, or draw them a picture.
- **Words:** ghost, star, up, catch, count, night, lonely, friend, happy, together, clouds, Moon.

### Feelings Faces (astronaut and alien characters)
- **Goal:** naming emotions and knowing what helps (self-management, empathy).
- **Say:** "How does the astronaut feel?" · "How do you know? Look at their face." · "What could help?" · "When did *you* feel like that?"
- **Focus:** facial clues (eyes, mouth, eyebrows). Make the face yourselves in a mirror.
- **Keep him going:** act out each feeling with your whole body · Let him invent a problem for the alien.
- **Then off-screen:** throughout the day, name feelings as they happen: "You look proud of that tower!"
- **Words:** happy, sad, angry, scared, surprised, frustrated, proud, calm, help, hug.

### Sink or Float
- **Goal:** predicting, testing, and noticing patterns (heavy ≠ always sinks).
- **Say:** "Float or sink?" · "Why do you think so?" · "Were you surprised?" · "What's the same about the floating ones?"
- **Focus:** his guess, then the result. Sort the floaters and sinkers into two groups and look for a pattern.
- **Keep him going:** "Find something that will surprise me!" · Keep score of *surprises*, not right answers.
- **Then off-screen:** bath-time experiment with 5 real objects. Predict first!
- **Words:** float, sink, water, heavy, light, guess, surprise, same, different.

### Moon Truck Rally
- **Goal:** problem-solving: notice the problem, think of a tool, try it, see what happens, say why it worked. Wrong tools are part of the fun, never a failure.
- **Say:** "What is the problem?" · "What could we use?" · "What do you think will happen?" · "Why did that work?" · "What else could we try?"
- **Focus:** the *why* after each fix: heavy rocks need a crane, a hole needs a ramp, a flat tyre needs air, dark needs light, falling rocks mean wait. Let him explain in his own words and add one word ("heavy", "steep", "loose").
- **Keep him going:** count the hops out loud with the dice · before he taps a tool, ask "Will this one work? Why?" · look at the problem icons ahead: "What will we need there?" · at an upgrade stop, ask which upgrade could help later.
- **Then off-screen:** make a ramp with a book for a toy car. Big ramp or small ramp: which goes further? Then build a pillow "crater" and a cardboard bridge.
- **Words:** problem, fix, tool, heavy, steep, flat, loose, tight, crater, ramp, meteor, tunnel, dark, wait, help.

### Biscuit's Snow Rescue
- **Goal:** listening for details and describing words (big, red, with carrots), helping others, and choosing a tool that fits the problem.
- **Say:** "What did Waffles ask for?" · "Which colour? How big?" · "What is in the way?" · "What do you think this gear will do?" · "Why did that work?"
- **Focus:** the describing words. Say the order again together before he picks ("a big… red… soup"). With the gear, the *why*: warm melts ice, light helps us see, strong things pull and lift.
- **Keep him going:** pick something wrong on purpose and see what happens to Biscuit · let him order a meal from you, and get one detail wrong · before he taps a gear, ask "Will this one work? Why?" · compare the pup's face before and after the meal.
- **Then off-screen:** one ice cube in warm water and one in cold water: which melts first? Or make a real soup together and let him take the family's order.
- **Words:** cold, warm, hungry, soup, pancakes, cocoa, big, small, on top, melt, blow, pull, lift, heavy, slippery, please, thank you.

### Cube Buddy
- **Goal:** following steps in order, looking closely, matching colours, and sticking with a long job. He is not expected to learn how to solve a cube by himself.
- **Say:** "Which colour is in the middle?" · "Which way is the arrow going?" · "What are we trying to make now?" · "Does your cube look like Cubby's?"
- **Focus:** the middle square. It never moves, so it tells you which side to turn. He looks straight at that side and turns it the way the arrow goes.
- **Keep him going:** start with Practise and add turns when it feels easy · watch the step's short video together first, then let him tell you what you are trying to make (💡 brings the lesson back) · the videos sometimes hold the cube another way up, but the trick is the same · stop after any stage, his place is saved · wrong turn? Press Oops, or hold Reset and show the cube to the camera again · swap jobs: he says the colour, you turn.
- **Then off-screen:** show somebody the finished cube. Then find something red, something blue and something yellow in the room.
- **Words:** middle, side, turn, same, different, again, flower, cross, row, finished.

### Template for any other game
Write a card in the same format before building the game, and add it here.
