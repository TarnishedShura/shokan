# SHŌKAN roadmap

## Quality phase (now)
1. Bug sweep ✅ (automated check of every page at phone, tablet and desktop sizes, as a new player, a veteran and signed in)
2. Phone and iPad layout pass ✅
3. Speed pass ✅ (pack wheel, night city, offscreen card animations)
4. Visual upgrade pass ✅ (rare-pull charge-up and Divine kanji slam, living cards, battle cut-ins and KO shatter, arena glow)
5. Balance pass ✅ (top 700 hand-rated, Strategize fixed, gentler Tower curve)
6. Wording and consistency pass ✅
7. Code cleanup ✅ (app.js split into 8 files in js/)

## Before going public
- Cheat-proofing: shards and cards live in each player's browser. A real fix needs server-side checks (the paid Firebase plan).
- Make dev tools owner-only on the server too (unlimited packs is already locked to the owner's account in the site).
- Decide on numbered or limited cards.
- AI moderation for the feedback board (text in context, plus screenshots), which needs Firebase server code on the paid plan. The word filter, flags and bans cover friends-only testing.

## Parked ideas for later updates
- Limited-time event modes (boss raids, themed weeks)
- Card upgrades beyond training (awakenings, evolved art frames)
- Clans or groups with shared goals
- Spectating friends' live battles
- More Arcade games
- Seasonal cosmetics (card backs and pack skins tied to seasons)

## Next big project: cinematic battles (motion-comic style)
Daniel's direction: like the edits people make from manga panels, with panels cut together to create movement. It should genuinely look good, with real motion, not just UI. Reference: his Roblox draft clip (arena title card, player entrances, VS slash, "THE DRAFT" title, each draw as a full-screen splash with a character-themed effect).
- **A: match intro (Draft first):** an arena title card, entrances, a VS slash, a "THE DRAFT" title, and each draw as a full-screen panel splash. One arena.
- **B: battles on a stage:** the 5v5 cards act as fighters with lunges, hits, knockback and panel cuts for skills.
- **C: 3–4 arenas** (rooftop at night, temple courtyard, ruined city, neon street), picked at random.
- **D: entrance effects:** about 15 effect styles (fire, lightning, ice, shadow, blood, wind, tech/math, blades, divine…). Hand-assign the top 700 using their signature moves; everyone else gets an effect based on their tier and finish.
- A **Cinematics: Full / Short / Off** setting, with Skip always available (iPad performance).
- **Preview approved (Dec 7):** `proto/cinematic.html` (arena title, panel-cut entrances, VS slash, ink "THE DRAFT", draw splashes in tech / lightning / fire styles, battle lunge plus a skill panel cut). Daniel and a friend liked it. Keep that quality for every arena and effect. Some AniList art doesn't suit hype moments (e.g. Gojo's goofy face), so effects need per-character crop choices or fallbacks.
- **Final Draft preview approved (Dec 7):** `proto/draft-cinematic.html` + `proto/cine-audio.js` + `audio/` is the reference build.
  - 2.5D painted-layer rooftop. Keep that style for every arena.
  - Entrances, VS slash, THE DRAFT title.
  - Quick reveal (most characters) vs featured splash (hand-picked).
  - Gag and bum styles.
  - Card-socket slots (A); manga frame (C) as a "Board style" setting; compact rows (B) on phones.
  - Category-by-category result ending in the Bum-off, then Victory.
  - Audio is real tracks from Pixabay (`audio/CREDITS.md`), looped on the beat. Sound effects only at key moments: punch on entrances, VS and clashes (faint and pitch-varied, full when the lead changes), flip, lightning, scratch, fanfare.
  - Lessons: never animate `transform` on the scaled stage (shake uses `translate`), and keep board slots in `minmax(0, 1fr)` columns so they fit.
  - **Built into the real Draft in v20.0** (Heart and Bum included, 75% fighter odds, old 6-pick battles still work).
  - **Skip rule (Daniel, Dec 7):** vs bots, pressing Skip skips right away. In live battles against another person, it only skips once both players have pressed Skip. Draft friend battles are async (each side watches their own replay), so there each player's Skip is their own. `CINE.open({ onSkip })` is the hook for live battles.
  - **v20.1:** drafting happens on the stage itself (portrait phones keep the page board).
  - **Next (Daniel's pick, Dec 7):**
    1. ✅ (v20.2) **Temple courtyard arena** for Draft: 2.5D painted layers in the same style as the rooftop, with `audio/music-temple.mp3` (samurai track, loop 13.96–40.44). The arena is picked at random per match, and the title card, colors and particles (petals or lanterns) match it.
    2. ✅ (v20.3) **Card battles on the stage:** both arenas and their songs. Gameplay and balance stay exactly the same; only the layout, sound effects and visual effects change to match the Draft cinematics (entrances, the VS slash, lunges and hits, panel cuts for skills, KO shatter).
    3. Later: arenas 3–4 (ruined city, neon street) once more songs are picked., then the full entrance-effect list (D). Non-fighter support roles in card battles still to do.
- **Non-fighters (slice of life, comedy, romance…):**
  - Raise Draft odds so about 75% of rolls are fighters (now about 60%), leaving 1–2 non-fighters per draft.
  - A **gag cinematic style** for them: shōjo sparkles and flowers, a chibi bounce, a giant sweat drop, a deadpan "…" panel, a record-scratch stop.
  - **Support roles in card battles** (heal, shield, buff, taunt/"distract") so a good non-fighter is worth a deck slot.
  - **New Draft category** for what non-fighters are good at, a broad one like Heart / Charisma / Plot armor, so their rolls have a clear home.
  - **"Bum" slot** (gag, from Daniel's Roblox reference): put your worst roll there, and the weaker the character, the more points it scores.
  - Both new slots need ratings for the 700 hand-rated characters, plus a plan for old saved battles that only have 6 picks.
- Start after the first round of friend playtest feedback.

## Next: Tower revamp (planned Dec 7, not started)
Its own format, not Draft or battle. The same 2.5D art style, styled after Capybara Go's tower.
- **Look:** one tall painted tower. Fighters are round medallion tokens (face crop, tier ring, HP ring around the edge): your 5 on your landing, enemies on the landing above. Boss floors show the boss as one big framed card. Phones upright are the main layout; PC and iPad are centered.
- **Climbing:** when you clear a floor, the camera pans up, your tokens hop up the stairs and the enemies drop in. Fights happen on the floor: tokens dash and bump, with damage numbers and shrinking HP rings, a few seconds per floor. Auto works throughout.
- **Background:** one continuous painting, never split per floor. Anything that crosses a floor line keeps going (very tall trunks; canopies opening around floors 8–12). Bands blend over a couple of floors: 1–10 tall trees, 11–20 town rooftops, 21–30 a cloud layer you climb through, 31–40 sunset above the cloud sea, 41–50 night and stars. Parallax layers, painted a section at a time for iPad.
- **Bosses (every 10):** a banner flag, a gate, red lighting, a slam intro and a music cue.
- **Combat (Claude's call):** keep the current Tower fight math. Add a pick of 1 of 3 tower buffs after each boss clear (e.g. +attack, +HP, a starting skill charge), kept for that tower; Auto picks for you.
- **Progress (Daniel):** cleared floors stay cleared, and attempts cost tickets.
  - Proposed: up to 5 tickets, +1 every 3 hours. A loss uses a ticket; a win doesn't. Each boss clear gives +2.
  - Up to 3 extra tickets a day can be bought with shards at a rising price (e.g. 200 / 400 / 800 欠片). Dev tools get unlimited.
- **After floor 50 (to decide):** Tower 2+ rather than an endless climb. Each tower reuses the band system with a new palette plus one new signature band (e.g. Tower 2: a shrine mountain in the temple palette), so new towers cost little art. Endless would need new scenery forever.
