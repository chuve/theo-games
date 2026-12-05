# Theo Games — Roadmap (IB PYP-aligned)

Theo is 3.5 (as of December 2026) and is being prepared for the IB Primary Years
Programme (PYP) at the International School of Kungsholmen (https://iskh.se/primary-years-pyp),
entry around age 5. PYP is inquiry-based, play-led and taught fully in English. New games
should build curiosity, English, self-management, social skills and care. They should not drill
academics: the arcade already covers counting, sums, shapes and letters.

## Design rules for new games

- **No fail states, no timers, no scores.** Guess, try, observe, try again.
- **Short sessions (5–10 min)** that end with an off-screen prompt ("Let's find something that floats in the bath!").
- **Spoken English throughout** via `tts-proxy`. Name objects, actions and feelings out loud. Russian is an optional second voice.
- **Built for co-play:** the game asks open questions out loud ("What do you think will happen?") for the parent to talk through.
- **Toddler controls:** big click targets, mouse or arrows only.
- **Light on the GPU:** must run well on the 2014 Mac mini (Intel Iris 5100).
- One self-contained HTML file per game, linked from `index.html`.

## Already built (skills/drill focus)

Count With Me, Add It Up, Shape Match, Rocket Shapes, Find the Key, Apple Road, Duck,
Plate Catch, Trophy Run (+ Kart), Gap Jumper.

## Proposed games, by PYP transdisciplinary theme

### How the World Works
1. **Sink or Float**: drag objects into a tub. Before each drop, ask "Will it float or sink?" (a 🤔 guess button), then show the result. Predict → test → notice.
2. **Mix the Colours**: pour paint pots together and add each new colour he finds to a palette.
3. **Ramp Lab**: tilt a ramp and roll a ball, car or block down it. Which goes farthest? Reuses the arcade's car art.
4. **Weather Window**: pick sun, rain, snow or wind and watch a garden change. Ends with "What's the weather outside today?"

### Who We Are
5. **Feelings Faces**: a character has a small problem. Pick the face that shows the feeling, then pick what helps (a hug, deep breaths, asking for help).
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

1. Sink or Float
2. Feelings Faces
3. Grow a Garden

Then pick from the rest based on what Theo gravitates to.
