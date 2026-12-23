# SHŌKAN: anime card gacha

Open unlimited packs of the 4,987 most-favorited anime characters on AniList.

## Run it

Double-click `index.html`. No server or install needed.
It needs an internet connection for the card art (from AniList) and the fonts.

## How it works

- **Packs:** 5 cards each, unlimited. Open 1, 10, 100 or 1,000 at a time.
- **Rarity** comes from popularity (AniList favorites). Each card is one weighted draw:

| Tier | Characters | Chance per card |
|---|---|---|
| 神 Divine | top 10 | 0.02% |
| 神話 Mythic | #11–60 | 0.13% |
| 伝説 Legendary | #61–250 | 0.65% |
| 極 Epic | #251–800 | 2.2% |
| 稀 Rare | #801–1,800 | 7% |
| 良 Uncommon | #1,801–3,200 | 20% |
| 並 Common | #3,201–5,000 | 70% |

  Within a tier, more popular characters are a little rarer.
- **Finishes (per card):** Holo 10% (3× points) · Full Art 2.5% (5×) · Alt Color 1.5%, Noir or Neon (8×) · Signed 0.3% (20×). Each finish is collected separately.
- **Packs:** Standard (100 欠片), seven genre packs (150: Battle, Romance, Slice & Comedy, Fantasy, Dark, Sci-Fi, Sports & Music) with the same tier odds but only that genre's characters, and Premium (600: Rare or better, rare finishes 2× as likely).
- **God packs:** 1 in 250 packs has all 5 cards Epic or better. **Pity:** 50 packs in a row without a Legendary+ guarantees one.
- **History:** your last 500 pulls and a luck tracker (your pulls vs. the expected odds).
- **Sets:** every series with 3+ characters is a set. Finish one to earn its 完全 seal.
- **Cards:** click any card to spin it in 3D (drag, arrow keys, F to flip).
- **Shards (欠片):** you earn 100 every 10 minutes (stored up to 1,800) plus more for duplicates. With *Unlimited packs (playtest)* off in Profile, a pack costs 100.
- **Feel:** packs and revealed cards tilt toward your mouse (or your phone's tilt on Android), can be grabbed and tossed, and spring back. Tear the top off, then drag cards out of the pack (or turn *Pull cards out by hand* off).
- **Save:** kept in this browser. Profile → *Your save* downloads it or loads it back.

## Files

- `index.html`: the page and the loading screen
- `style.css`: the look
- `js/`: the game, split by area. The files load in this order and share one scope:
  - `core.js`: data, save, shards, the card and the pack
  - `open.js`: opening packs, the 3D viewer and card popups
  - `pages.js`: Home, Collection, Binder, Sets, Profile, achievements, missions, trade-up, cosmetics
  - `arcade.js`: Arcade games, luck stats, events, the hunt list
  - `online.js`: sign-in, cloud save, friends and trades
  - `feedback.js`: the feedback board
  - `cine.js`: cinematics engine (rooftop arena, effects, splashes, the result clash, real audio)
  - `draft.js`: Draft Battle
  - `battle.js`: card battles, live friend battles, Tower and dev tools
  - `hub.js`: navigation, unlocks, tips, seasons, training, sharing, the router and start-up
- `sfx.js`: sounds
- `bg.js`: the night city
- `data.js`: the 5,000 characters (AniList, Dec 2026)
- `ratings.js`: battle ratings (six fight stats plus Heart) and signature move names
- `audio/`: cinematic music and sound effects from Pixabay (`audio/CREDITS.md`)
- `proto/`: the approved cinematic previews (reference builds, not part of the game)
- `firestore.rules`: online security rules (paste into Firebase when they change)

`index.html` page · `style.css` look · `app.js` game · `sfx.js` sounds · `bg.js` night city · `data.js` the 5,000 characters (AniList, Dec 2026) · `ratings.js` Draft Battle ratings

Fan project for personal use. Character names and art come from AniList and belong to their creators.

## Phase 4
- Packs are now foil packs: puffy body, crimped zigzag seals, creases, side edges you can see when tilted, and a shine that bends over the bulge.
- **Binder**: 9 pockets per page. Drag a page (or use the arrows or arrow keys) to turn it. Sort by number, anime, rarity, best finish, name or newest. Jump to any name, anime or #rank.
- **Trade-up**: fuse 10 spare copies of one tier into a random card of the next tier. It only uses extra normal copies, so your first copy and every rare finish are always kept.
- **Showcase**: pin up to 5 cards from a card's popup. They show on a shelf on your Profile.
- **Achievements** (28, each with a shard reward) are listed on your Profile.
- **Daily missions**: 3 new ones each day on Home, plus a bonus for finishing all 3, which also builds a streak.

## Phase 5
- Pack seals are now clean and flush: no crimp stripes.
- **Music**: an optional lo-fi city loop, generated live. Turn it on with the ♪ button in the header, or in Profile settings, which also has a volume slider.
- **Montage**: opening 10 or more packs streams every card onto a wall while the rarity tally counts up, before the big reveals. You can turn it off in settings.
- **Cosmetics** (Profile): 6 card backs and 6 pack finishes, bought with shards and equipped with a tap.

## Phase 6
- **Skip** now works during the big reveals, too.
- **Featured pack** (second in the carousel): a different anime every Monday. Its characters are 3× as likely, and the pack has its own pity counter.
- **Crafting**: open any card you don't own and press ⚒ Craft to make it for shards. Prices go from 300 (Common) to 25,000 (Divine).
- **Trading**:
  - Your player ID is on your Profile.
  - To send a copy, open the card, press 🎁 Send to a friend and enter their ID. The site makes a code.
  - The friend pastes the code under Trading on their Profile. Each code works once, and only for them.
- **Inspect** (⛶ in a card's popup): the card fills the screen and tilts with your mouse or phone so the foil catches the light. Drag to spin it; it settles on the front or back. Press F or use the Flip button.

## Phase 7: Arcade
Five mini-games that pay shards:
- **Guess the Character**: 10 rounds. Faster answers and streaks pay more, up to 150.
- **Higher or Lower**: pick who has more AniList fans. Pays 8 per streak, up to 150.
- **Memory Match**: 8 pairs. Fewer moves pay more, from 30 to 140.
- **Minesweeper**: Easy, Medium or Hard, paying 40, 90 or 160. Clearing under par time adds 25%. On phones, long-press or use Flag mode to flag.
- **Shard Clicker**: click the crystal for sparks and buy upgrades that mine sparks on their own while the site is open. Every 100 sparks refines into 1 shard.

All five share a daily pool: the first 1,500 shards each day pay in full, then games pay 10% until midnight. The Arcade also adds 8 achievements and a new kind of daily mission.

## Phase 8
- **Card levels**: every copy you've ever pulled of a character counts toward its level, from 1★ up to 5★ (at 1, 3, 6, 12 and 25 copies). Trading or fusing copies away never lowers a level. Each ★ above 1 adds 10% to the card's points, and 3★ and up get a glowing border (5★ is rainbow).
- **Luck stats** (History page): cards since your last Legendary+, Mythic+ and Divine, your longest waits, your average gap between Legendary+ pulls against what's expected, and the last 14 days with your luckiest day.
- **New Season pack**: 109 new characters from Fall 2026 anime, plus the existing characters from this season's top 30 shows.
- **App**: install it from your browser (Profile → App). It works offline, keeps character art cached, and shows a "new version" bar when the site updates.

## Phase 9
- **New pack covers**:
  - Each pack has an art window that cycles through its top 4 characters.
  - Each category has its own pattern: slashes for Battle, petals for Romance, cracks for Dark, circuitry for Sci-Fi, and so on.
  - The kanji and the pack's name sit in a header below the window.
  - Pack finishes tint the wrapper and frame and add a gloss over the art.
- **Weekend events** (Friday to Sunday): they rotate between Holo Weekend, Divine Descent, Premium Sale, Blessed Weekend and Shard Rush. A banner on Home shows the live event, or the next one.
- **Hunt list**: in any card's popup, pick a finish and press 🎯 Hunt (up to 10 cards). Hunted cards show a 🎯. Pulling one, or getting it by crafting or trade, triggers a "Bounty claimed" moment.
- **Bigger reveals**:
  - Mythic and Divine pulls get a slow-motion zoom with a flash and letterbox bars.
  - Each finish has its own effect: Holo gets a sparkle ring, Full Art gets light rays, Alt Color glitches, and Signed gets an ink brush stroke and a seal stamp.
  - God packs slam down with a shockwave.

## Phase 9.1
- Every pack cover now shows different characters, so no character appears on two packs.
- You can hunt any finish of a card, even one you already own (for example Holo Gojo or Signed Gojo), and you can hunt several finishes of the same character.
- **New finish: Full Art Signed.** It's the rarest finish: 1 in 1,250 cards, worth 40× points. It's full-bleed art with a signature, a rainbow frame and its own reveal. Regular Signed now uses the classic card frame.
- God packs are back to 1 in 250.

## Phase 10: online friends
- Sign in with Google from the Friends tab or the button in the header, then pick a username.
- **Cloud save**: your collection syncs to your account, so the same save works on any device. If both a device and your account have progress, you choose which one to keep.
- **Friends**: add friends by username, accept requests, and visit their profiles (showcase, stats and hunt list).
- **Trades**: offer up to 5 of your spare copies for up to 5 of theirs. Your offered cards are held until your friend answers. Accepting swaps the cards on both sides, and declining or cancelling returns them.
- **Card market**: search a character to see which friends own it, which friends have cards you're hunting, and which friends are hunting your spares.
- **Leaderboard**: rank yourself and your friends by points, characters, Divines, 5★ cards or packs opened.
- Firestore security rules are in `firestore.rules`.

## Phase 11
- **Profile look**: pick a banner and a title from your achievements, and make any card you own your avatar. Friends see these on the friends list, the leaderboard and your profile.
- **Card titles**: cards earn labels from how you got them, like God pack, Pity pull, Bounty, First Divine, Crafted, Fused, Traded from…, Gift from…, or the name of the weekend event.
- **AniList bios**: each card's popup shows a short character bio from AniList.
- **Friends tab**: an activity feed of friends' big pulls. A trade with nothing asked in return is sent as a gift 🎁.
- Player IDs and trade codes are gone. 🎁 in a card's popup now opens a trade with a friend.

## Phase 12: Draft Battle
- **Draft** tab: roll a character and place it in one of six empty categories (Strength, Speed, Ability, Battle IQ, Intelligence, Durability) until all six are filled. You get one reroll, and ratings stay hidden until the reveal. Both teams are then revealed category by category, and the highest total wins.
- **Ratings**: the 450 most popular characters are hand-rated 1–100 per category in `ratings.js`, on one scale across every anime. Everyone else in the top 1,200 gets an estimate from their series' rated characters or their genres (marked ≈).
- **vs Bot**: Easy, Normal or Hard. A win pays 40, 80 or 150 欠片. Every ★ level on a card you own adds 1 to its score.
- **Daily Draft**: the same rolls for everyone each day, with no owned-card bonus. One try, paid by score, plus 50 for beating Par (the score of a perfect-knowledge drafter). Friends' scores show beside yours.
- **vs Friends**: you draft first and your friend drafts the same rolls later. A win pays 100 欠片 and moves your draft rating (also on the Friends leaderboard).
- Wins pay for the first 5 a day (bots and friends together). Six new achievements and a "Win 2 Draft Battles" daily mission.
- `firestore.rules` has a new `battles` section.

## Phase 12.1
- Draft screens now play in a neon arena: a moving grid floor, swaying spotlights and a 対決 sign behind the boards.
- Your board and your opponent's board sit side by side on computers and tablets, with the roll between them. On phones the roll sits on top, with your board under it and your opponent's board under yours.
- You see the bot's pick in each category as soon as you've both made that pick. Daily Draft (Par) and friend battles show the other side face-down until the reveal, because both sides get the same rolls.
- Fixed rolled cards looking washed out and blurry on iPhone.
- New loading screen: diagonal columns of character cards scroll behind the logo with a progress bar. It only appears when loading takes more than a moment.

## Phase 13: Card Battles (part 1)
- **Battle** tab: build as many named decks of 5 as you like. Each slot is a specific copy, so your Signed Gojo and your Normal Gojo are different cards.
- **Fights are 5 on 5 and turn-based.** Cards act fastest first, and each turn you pick Attack, a Skill (once its energy bar is full) or Guard, then a target. **Auto** lets the AI play for you, and you can switch it on or off mid-fight. Battles run at 1×, 2× or 4× speed.
- **Stats come from the Draft ratings:**
  - Strength: attack
  - Durability: HP and defense
  - Speed: turn order and dodging
  - Ability: skill power
  - Battle IQ: critical hits
  - Intelligence: how fast energy fills
- **Collection bonuses:** tier adds up to +25% (Divine), each ★ level adds +3%, and finishes add +2% (Holo) up to +8% (Full Art Signed).
- **Skills** come from each card's best stat: Heavy Blow, Flurry, Signature (hits every enemy), Counter Stance, Strategize (team buff) or Taunt (shield).
- **Bots** build a team close to your deck's power. Wins pay 60 欠片 (Easy), 120 (Normal) or 200 (Hard), with 5 paid wins a day. There are 3 new achievements and a daily mission.

## Phase 13.1: live friend battles
- In **Battle → Battle a friend**, pick a deck and challenge a friend. They accept with one of their own decks, and both of you jump straight into the fight.
- **Turns are live.** You get 40 seconds per move; after that, Auto moves for you, so a battle never gets stuck. If you both turn on Auto, it plays itself. Your screen shows when your opponent is on Auto.
- **Both screens replay the same fight** from a shared seed and the list of moves, so the results always match.
- **Rejoin:** if you leave a battle, you can come back to it from the hub. Forfeiting is a loss.
- Wins pay 150 欠片 and count toward the same 5 paid wins a day. Each win or loss moves your **battle rating**, which shows on a ladder in the Battle tab and on the Friends leaderboard.
- `firestore.rules` has a new `duels` section.

## Phase 14: shards only
- Packs now cost shards. Existing players get 1,000 欠片 once to start.
- **Unlimited packs (dev testing)** is still a switch in Profile → Settings, for now.

## Phase 15
- **Battle visuals:**
  - A card that gets hit flashes a red outline (gold for a crit) and dodges show a side-step.
  - A streak shoots from the attacker to the target.
  - Every skill has its own effect: a shockwave for Signature, an impact flash for Heavy Blow, a shield bubble for Taunt, crossed blades for Counter and a green aura for Strategize.
  - A scrollable battle log sits under the controls.
- **Tower** (Battle → Tower): 50 floors of fixed teams that are the same for everyone, with a boss team from one anime every 10 floors. Each floor pays shards the first time you clear it, boss floors pay a lot more, and 5 new achievements give titles. Your best floor is on the Friends leaderboard.
- **Dev tools** (only the TarnishedShura account sees them): unlimited packs, +10,000 欠片, reset daily paid wins, set or reset Tower progress, and rating editing in any card's popup. Edits are saved online and apply for everyone. "Copy rating edits" exports them so they can be baked into `ratings.js`.
- **Smoother pack wheel on phones and tablets:** the wheel no longer recolors every pack on every frame.
- `firestore.rules` has a new `config` section (anyone can read it; only the owner can write).

## Phase 15.1
- Tower fights now start on Auto at 2× or faster, hits land harder and enemies have a bit less HP. An early floor takes about 10 seconds.
- **Skip ⏭** in bot and Tower fights finishes the fight instantly on Auto. It isn't available in live friend battles.

## Phase 16: simpler layout
- **5 tabs:** Home, Collection, Play, Friends, Profile. Collection and Play have a row of sub-tabs (Cards, Binder, Sets, Trade-up, History · All modes, Battle, Tower, Draft, Arcade). New modes go inside a group, so the top bar stays the same size.
- **Play hub:** every mode in one place, with what's left today (paid wins, Daily Draft, next Tower floor, Arcade pool).
- **Modes unlock as you play:** Arcade at 3 packs, Draft at 10 packs, Battle and Tower at 25 characters. Each gets a "New mode unlocked" intro the first time, and locked modes show what's needed. Existing players keep everything they already qualify for, with no intros. Daily missions only use modes you've unlocked.
- **Today panel on Home:** missions done, a live event, the Daily Draft, your next Tower floor, challenges from friends, and the next unlock.

## Phase 17
- **Tips:** new players get a 4-step tour of Home. Battle, Tower, a first fight, Draft, drafting and the Arcade each show a short tutorial the first time they open. Existing players skip them; the owner can replay them from Dev tools.
- **Seasons:** Draft and Battle ratings reset each month. If you played rated friend matches that month, you get paid by rank (🥉 Bronze 200, 🥈 Silver 500, 🥇 Gold 1,000, 💎 Diamond 2,000, 🌈 Legend 4,000 欠片). Silver and up also earn a profile title like "December 2026 Battle Gold". Rank badges show on the ladders.
- **Training:** in a card's popup, spend spare normal copies and shards to raise its battle stats by +2% per level, up to +20%. It applies in every battle mode, including live battles with friends.
- **Sharing:** 🔗 Share on cards, decks and your Tower record makes a link anyone can open, with no account needed, showing the cards and an "Open your own packs" button.

## Phase 18: quality pass
- **Bug sweep:** an automated check of every page at phone, iPad and desktop sizes, signed in and out. Fixed a binder page-turn error and a first-load error in the night city.
- **Layout:** bigger Tower floor buttons on phones; draft category labels are easier to read.
- **Speed:** on the pack wheel only the front pack animates; the night city draws at 30 fps on phones and tablets and pauses behind full-screen pages; cards scrolled out of view pause their animations.
- **Visuals:**
  - Legendary and up pulls charge up before the reveal; Divine pulls get a kanji slam and a screen shake.
  - Rare cards show a slow shine and Mythic and up cards sparkle.
  - Skills get an anime-style cut-in, knockouts shatter, and the arena glows in the color of the strongest card.
- **Balance:**
  - 250 more characters are hand-rated (the top 700 now).
  - Strategize now gives +40% damage, gives allies energy and hits harder; at equal power all six skills now win 49–51%.
  - The Tower curve is gentler: a mid-tier deck reaches about floor 15, a strong collection about floor 30, and floor 50 is endgame.

## 19.4: anime label fix
- 116 characters were labeled with a show they only cameo in (Saiki K. showed *Assassination Classroom*, Holo showed *Eromanga Sensei*). Each character now shows their most popular anime where they have a main or supporting role. This fixes cards, the binder, Sets, genre packs and Guess the Character.
- 44 shows were added for those characters. Sets changed slightly (622 now); set seals you already earned are kept.
- Tower boss floors are pinned to their anime, so data updates don't change them. This week's Featured pack stays PSYCHO-PASS.

## 19.5: feedback board
- **Feedback tab:** signed-in players post 🐞 bugs, 💡 ideas or 💬 other notes (up to 1,000 characters), and reply to each other (up to 500). Each post shows the version it was written on.
- **⚑ Report** in any card's popup starts a post with that card attached; tapping the card in a post opens it.
- **Screenshots:** one per post, shrunk to a small JPEG. They stay hidden until someone taps "Show screenshot".
- **Keeping it clean:** a blocked-word list is checked by the site and again by the Firestore rules, so it can't be skipped. Anyone can 🚩 flag a post or reply. Players must wait 15 seconds between posts and replies.
- **Owner tools:** set a post to Open, Fixed (stamped with the version) or Won't fix, delete anything, see flagged posts, and ban or unban players from posting. The ban list is also in Dev tools.
- The Feedback tab shows a badge for new posts and replies.
- The blocked words are `BAD_STEMS` / `BAD_WORDS` in `js/feedback.js` and the `clean()` pattern in `firestore.rules`; change both together.
- `firestore.rules` has new `rate`, `feedback` and `feedbackImg` sections.

## 19.6: feedback votes
- Each post has ▲ upvote and ▼ downvote buttons. You can't vote on your own posts, and you can switch or take back your vote. The rules only let each player add or remove their own vote.
- **Newest / Top** sort: Top ranks posts by votes plus half a point per reply. 🚩 Flagged stays a filter on your account.
- `firestore.rules`: posts now carry `up` and `down` lists.

## 19.7
- **Feedback** is its own tab now, between Friends and Profile. On phones it shows as ⚑ so all six tabs fit.
- On tablets held upright (iPad portrait), the tab bar now sits on its own row. Before, it was squeezed into the header and cut off Friends and Profile.

## 19.8: name settings
- **Profile → Settings:** show character names **Romanized** (Satoru Gojou) or in **Japanese** (五条悟), and anime titles in **English** (Attack on Titan) or **Romaji** (Shingeki no Kyojin). The other form shows as the smaller line on cards and in popups.
- Searches match both forms of a character's name in either setting.

## 19.9: faster trade-up, nicer settings
- **Trade-up options:** keep 1, 2 or 3 copies of each card. Rare finishes count toward that and are never used. You can also choose to never use favorited cards. Card training follows the same rules.
- **Fuse everything** runs every tier from Common up in one go, so new cards can be fused again in the same run. **Fuse all [tier]** does one tier. Both show a **Before you fuse** preview (copies used, cards made, what's kept) with Confirm / Cancel.
- **Settings look:** checkboxes are now neon on/off switches, and volume sliders have a pink-to-cyan fill and a glowing knob.

## 19.10: simpler Battle page
- One **deck bar** at the top (pick a deck, see its 5 cards) that every mode uses, including accepting and sending friend invites.
- Friend **invites and battles in progress** show in a highlighted strip at the top.
- Three mode cards like Draft's: **vs Bot**, **Tower** (with a progress bar) and **vs Friend** (friends, recent results, and the ladder behind a 🏆 button).
- Rules moved into **How battles work**. Decks have their own page at `#/battle/decks`.

## 20.0: cinematic Draft
- **Cinematics** (`js/cine.js`, ported from `proto/draft-cinematic.html`): arena title on the 2.5D painted rooftop, both players' entrances, the VS slash and THE DRAFT title. Then draw splashes and a result where each category's two cards clash in the middle, ending with the Bum-off and Victory or Defeat. Score math and pay are unchanged; the result is settled before the show.
- **Draw splashes:** about 120 hand-picked characters (by vibe, not rarity) get a full splash in one of six styles: fire, lightning, tech, aura (color and kanji per character), love, gag. A very weak roll can get the bum splash. Two splashes per draft at most. Everyone else gets the quick reveal.
- **Settings** (Draft page and Profile): Cinematics Full / Short / Off (Off while Reduce animations is on) and Board style (card sockets or manga frames). Phones get compact rows. Skip is always there, and Esc or Space skips too.
- **Players:** you enter with your avatar (else your best card). Bots have mascots: Easy Mako, Normal Reigen, Hard Meruem, Par L.
- **Heart and Bum:** two new categories, so drafts have 8. Heart is hand-rated for the 700 (charisma, bonds, plot armor); everyone else is estimated. Bum is worked out from the five fight stats (weaker = more points).
- **Roll odds:** about 75% of rolls are now fighters (was about 70%).
- **Old battles:** drafts store a version. Friend challenges and Daily Drafts made before 20.0 keep their 6 categories and old roll odds, so they still replay and score correctly.
- **Audio:** the rooftop phonk track and real sound effects play only during Draft; the site's own music pauses meanwhile and comes back after.

## 20.1: drafting on the stage
- The whole match is now one scene: intro, then the draft board on the rooftop (your slots left, the opponent's right, the roll in the middle with Reroll), splashes cut in over it, cards fly into their slots, and the reveal clashes play on the same board. A ← Leave button sits in the corner; Skip only shows while something is playing.
- Portrait phones (and Cinematics Off) keep the page board with compact rows, since the stage is too small to tap there.

## 20.2: temple courtyard arena
- A second arena for Draft: a temple courtyard at dusk (pagoda, torii, stone lanterns that flicker, drifting mist, falling petals, cherry branches), painted in the same 2.5D layer style, with the samurai track (`music-temple.mp3`). Each match picks an arena at random; the title card, colors and page background match it.
- Dev tools: an Arena setting (Random, Rooftop or Temple) to force one for testing.

## 20.3: card battles on the stage
- Card battles (bots, Tower and live friend battles) play on the cinematic stage in the rooftop or temple arena with its song. Gameplay, balance and rewards are unchanged.
- Intro: arena title, entrances (each side's best card), the VS slash and a BATTLE title. The Tower skips the intro on Auto and uses the short one otherwise, so it stays quick.
- Field: your five cards on the left, theirs on the right (back column of three, front column of two), with the log, actions, Auto and speed in the middle. Cards lunge across the ring; hits freeze and shake with a punch sound, crits and heavy skills hit harder, KOs shatter with an impact frame.
- Skills: a slanted manga panel with the character, the move name and their splash style's effect (fire, lightning, tech, aura, love).
- Finish: VICTORY or DEFEAT slams in, then the results page with rewards.
- Skip: vs bots and in the Tower it skips right away. In live friend battles it only happens once both players press it (`skA`/`skB` on the duel: 1 = the intro, 2 = the fight); the waiting side sees "Waiting for … to skip".
- Portrait phones and Cinematics Off keep the page layout.

## Hosting
The site lives at https://tarnishedshura.github.io/shokan/ and updates whenever the repo changes.

## v21: Tower revamp
- **One tall painted tower** (`js/tower.js`), climbed floor by floor like Capybara Go's tower. Phones upright are the main layout; PC and iPad show a centred column.
- **Painting:** four parallax layers (sky, far, tower, foreground) painted a section at a time as you climb, plus a particle layer. Height bands blend into each other: 1–10 giant trees, 11–20 town rooftops, 21–30 a cloud layer, 31–40 sunset over a cloud sea, 41–50 night and stars, an aurora at the top. Scenery crosses floor lines without seams. Drag or scroll to look around; it drifts back to your floor.
- **Climbing:** your 5 are round medallion tokens (face, tier ring, HP ring) on your landing; the next team waits on the landing above. Fights happen on the floor (dash, bump, damage numbers) using the same fight math as before, on Auto. A win: your tokens hop up the stairs, the camera pans up, the next team drops in. **Auto-climb** keeps going until a loss.
- **Bosses (every 10):** a gate, a banner flag, red lighting, a BOSS slam and the arena song. The boss stands as one big framed card with 4 guards. Each boss clear lets you pick 1 of 3 **tower buffs** (attack, HP, skill energy, …) that last for that tower; Auto-climb picks for you.
- **Tickets 🎟:** hold up to 5, +1 every 3 hours. A loss uses one, a win doesn't (it's taken at the start and given back on a win, so leaving mid-fight counts as a loss). Each first boss clear gives +2. Buy up to 3 a day for 200 / 400 / 800 欠片. The dev account has unlimited.
- **Tower 2 and up:** clearing floor 50 opens the next tower: same bands, a new palette and one new signature band (Tower 2: dusk shrine mountain with cherry trees and the temple song; Tower 3: neon city). Later towers are harder and pay more. Tower 1's floors and bosses are unchanged.
- Cleared floors stay cleared. The leaderboard's Tower column now counts floors across all towers. New achievement: Second ascent (clear Tower 2).
- `btRun` accepts `view` and `box` options so another layout can draw the same fight.

## v21.2: set complete celebration
- Finishing a set plays a full-screen moment: a gold 完成 stamp, the set's top faces fanning into a row, rays and confetti, with a link to the set. Tap to close.
- Completed sets on the Sets page get a slow gold shine.

## v21.3: Today panel
- Each item on Home's Today panel gets its own accent colour (missions yellow, Draft purple, Tower orange, challenges pink), an icon badge and a lift on hover.

## v21.4: Arcade cabinets
- The Arcade's game tiles look like arcade cabinets: each game has its own neon colour, scanlines, a big faded icon in the corner and a blinking ▶ PLAY.

## v21.5: Binder look
- The binder looks like a collector's binder: a purple leather cover with gold stitching and gold corners, ring clips on the spine, paper-grain pages, sleeve pockets with dashed outlines when empty, a gold page-number tab, and cards lift slightly on hover.

## v21.6: pack opening backdrop
- Behind the cards when opening packs: slowly turning pink and cyan light rays, a soft glow under the cards and a faint 召喚 watermark. Lag-free (CSS only, and the rays stop with reduced motion).

## v21.8: mobile fixes
- Long names fit inside the profile card (smaller on phones, wrap if needed).
- Achievements on the Profile page fold away: tap the heading to open them; a progress bar shows how many are unlocked.
- Turning a binder page on a phone no longer pushes the page sideways (the turning page is clipped to the binder).

## v21.9
- Auto-save: uploads 12s after your last change but never waits more than a minute while you keep playing, and also saves when the page is closed.
- Binder: the pictures of the pages on either side are loaded ahead, so turning a page doesn't land on blank cards.
- Achievements: a Show all / Hide button makes it clear the section opens.

## v21.10: binder page turn
- Cards are flattened onto their page while it turns (no per-card 3D tilt or glare), binder pictures load and decode right away instead of lazily, and a tapped card no longer stays tilted on touch screens.

## v21.11: binder turn draws on top
- The binder itself is flat and each turning page carries its own perspective, so a page turning forward always sweeps over the left page (counterclockwise) instead of slipping under it.

## v21.12: Arcade games restyled
- Every game sits in an arcade cabinet in its own neon colour: a flickering marquee, an LED score readout, a CRT screen with scanlines, and a shake with a red flash on mistakes.
- A start screen ("PRESS START", rules, high score) before Guess, Higher or Lower, Memory and Minesweeper; Play again skips it. Results show STAGE CLEAR or GAME OVER, the shards rolling up, and a flashing NEW HIGH SCORE.
- **Guess the Character:** glitchy static that clears as the face sharpens, a segmented timer that turns red near the end, A–D arcade buttons, streak pips, and CORRECT / MISS / TIME UP stamps.
- **Higher or Lower:** a VS lightning bolt, the winner slides across each round, a combo counter, and the loser's card cracks and falls.
- **Memory Match:** neon card sockets, a gold burst and +PAIR or COMBO on matches, a red shake on misses.
- **Minesweeper:** a green LCD board, red 7-segment mine counter and timer, a face button (tap it for a new game), cells opening in a ripple, mines going off in a chain, and a light sweep on a win. The level is picked on the start screen.
- **Shard Clicker:** a glowing crystal with rings, sparks and a click combo; power-ups show an icon, level pips and a POWER UP flash; refining bursts into 欠片.
- Sounds: real recorded effects for right and wrong answers, flips, matches, explosions, power-ups and wins; small code-made blips only for taps and the shard roll-up. Gameplay and payouts are unchanged, and everything stops with reduced motion.

## v21.13: Binder, Today, pack speed, support roles
- **Tower:** the tower picker (which looked like a notification) is hidden until Tower 2 unlocks, then shows kanji tiles (壱 弐 …) with a ✓ on cleared towers.
- **Binder:** owned cards sit in sleeves glowing in their tier colour, completed sets get a gold 完 seal, a fill bar under the title, and an LED page counter.
- **Today panel:** progress bars (missions, Tower floor, next unlock), countdowns (mission reset, events, Daily Draft), items slide in one by one, and anything ready (a reward to claim, an unplayed Daily Draft, a live event, friend challenges) glows.
- **Pack speed on phones/tablets:** while the pack wheel spins, the blend-mode shine layers and glow switch off (back when it stops), and only the front pack's shine updates. Big-pack summaries build 20 cards up front instead of 40, and off-screen cards skip drawing. The card-pause observer now scans once per frame.
- **Support roles in card battles:** non-fighters whose Heart beats all their fighting ratings (and are under 60 in all of them) get a support skill instead: 💚 Heal (most hurt ally), 🔰 Barrier (team shield, 2 rounds), 📣 Rally (+40% damage and +35 energy to allies), 🌀 Distract (enemies lose energy and often miss). They build energy faster with high Heart. Balanced with bot-vs-bot sims: a support in the 5th slot now wins 43–51% against an equal-power fighter (non-fighters used to win about 34%).

## v23.1 — beta / playtest ready
- **Beta chip** by the logo (and footer links): a no-account feedback form (fun 1–5, knew what to do, would come back, optional comment; up to 5 per browser) and an About note: made by one student with help from AI (Claude), free forever, no ads or payments, never for profit.
- **Anonymous play stats** (js/beta.js): a random id per browser; active minutes, sessions, days visited, packs, pages reached and minutes-to-milestone (first pack, 10 packs, big pull, each unlock, first arcade game, daily draft, first battle). Skipped for the owner and on localhost. Owner-only summary at **#/ptstats** (return rates, funnel, page reach, all feedback).
- **Firestore rules**: `pt` and `ptfb` are write-only with strict shapes; only the owner can read them. Publish firestore.rules in the Firebase console.
- **The street is now an unlock** (Open 10 packs, alongside Draft). New players get the classic pages first; the street brings a 4-step tour, and a first visit starts at the Arcade. Players who already had 10+ packs keep it with no intro.
- Link previews (Open Graph + preview.png), new footer wording, walk hint moved into the sky.

## v23.0.1
- Home: back to the city backdrop. The shop scene is gone; the wheel keeps a soft glowing dais and light pool that fade into the city.

## v23.0 — the pack shop (Push 3)
- Home: the pack wheel now stands on a glowing dais inside a painted pack shop: shelves of pack boxes in every pack's colours, neon 召喚屋 / パック pillars framing the page, a shop window onto the rainy city behind the wheel, spotlights on the dais, gacha capsule machines on wide screens and a glossy tiled floor. Painted once (and on resize), so spinning stays smooth; off with Simple menus.
- Shard Clicker: pickaxes and drills now strike the crystal's real outline, miners flank its base (the front pair hit the crystal, the rest work their own shards), and the crystal sits still on the floor.

## v22.5 — Shard Clicker crew
- Every power-up now appears around the crystal and works: pickaxes orbit and tap in (up to 24), miners swing on the floor (up to 8), neon drills bite into the base (up to 4), glowing torii stand behind it (up to 3). Past the cap a ×N badge shows the real count. Newly bought helpers scale in; passive income puffs sparks into the crystal each second.

## v22.4 — side dressing for wide screens
- Each room paints props into the extra side space: Dojo banners, bokken rack and taiko; Draft Hall pillars, palms, sconces and tables (floor tiles now reach the edges); Arcade claw machine and a spare cabinet; Daily kiosk bookshelves, lanterns and sake barrels; Notice Board flyers, street lamp, bike and bin; Sets wall extra lanterns and a stone tōrō; Forge tool rack, anvil, chains and barrel.

## v22.3 — real room extensions
- Wide screens: every room now paints its walls, floor, pillars, bricks and ropes out past the edges (no more mirroring), with a soft shadow toward the screen edge.
- Info card, title and buttons scale up on large PC screens; when a room leaves a wide side margin, the card sizes itself to sit there.
- Your Room: the right-hand plant no longer hides behind the display case.

## v22.2 — wide screens and Your Room rework
- Street: wide screens show more of the street instead of zooming the road off the bottom; tap a building to walk to it, tap again to go in.
- Rooms on wide screens: walls, floor and sky continue past the room's edges (softly blurred and shaded) instead of black bars.
- Your Room rebuilt: banner colour tints the walls, bed, rug and lights; the window shows the real time of day; poster wall of your best-progress series; glass display case with floating holo cards; trophy shelf with a Tower model that grows, draft medal, battle belt and achievement rosette; CRT showing your last big pull on loop; Mochi the blob pet (tap to pet; earns a bow, hat and crown at 10/25/50 achievements); plants, manga, beanbag.
- Favourite frame name tags sit inside the outline.

## v22.1 — four more rooms
- **Your Room** (Profile): framed favourite cards (your Showcase, else your rarest), best-pulls shelf, trophy shelf (battle record, Tower floor, draft tier, achievements), a live stats PC, and your name plate with avatar.
- **Notice Board** (Feedback): the top posts pinned up as flyers with kind tag, votes, replies and a screenshot marker. Tapping one opens its thread in List view.
- **Sets lantern wall**: 24 lanterns that fill with light as you collect each series; finished sets get a 完 seal.
- **The Forge** (Trade-up): spares fly into ten slots around the brazier; forging burns them and the new card rises from the fire. Keep/favourite/fuse-all options stay in List view.
- Dojo dummy selection boxes hug each dummy instead of overlapping the deck shelf; room titles sit clear of the art.

## v22.0: the street and the rooms (js/world.js)
- **Play** is now a rainy neon street you walk along (drag, scroll, arrow keys or the icon bar). It loops endlessly, and cars drive by and leave once they're off your screen. Buildings: Arcade, Notice Board, Battle Dojo, Draft Hall, Daily Draft shop, Your Room, and the Tower gate with the real Tower behind it (a beacon marks your floor). Each building's card shows live status: paid wins left, the arcade pool, Daily done or not, Tower floor and tickets, and a lock with progress for modes that aren't open yet.
- **Battle → Battle Dojo:** your real deck on the shrine shelf (Switch cycles decks, Edit decks), three sparring dummies for Easy/Normal/Hard bots (tap twice to fight), friend challenges as wooden plaques, your record on a scroll.
- **Draft → Draft Hall:** the garapon drum starts a bot draft (Easy/Normal/Hard on the card), the split-flap board shows your draft rating and tier, side tables show friend drafts (yours to play glows red), and the lit doorway leads to the Daily Draft shop.
- **Daily Draft shop** (#/draft/kiosk): ring the bell to play today's draft; once played, the 8 cards flip to show your picks, a receipt shows your score and rank among friends, and today's best are chalked on the board. The lucky cat waves.
- **Arcade:** five cabinets with little attract-mode screens and a ticker with today's pool; tap twice to play.
- Every room has **← Street** and **☰ List view** (the classic page, which still has everything: settings, explanations, friend lists). **Settings → Simple menus** turns the street and rooms off entirely.
- Painted once per visit and slid by the camera; phones zoom in and pan; Reduce animations stops all of it.

## v24.0 Winter Festival (Dec 21 – Jan 5)

- **Dates** live in `XMAS` (js/core.js). `?xmas=1` previews the festival out of season, `?xmas=0` turns the preview off. Everything seasonal checks `xmasOn()`.
- **Holly Jolly pack**, and the **Frost** finish (0.4% in every pack, holiday only). Frost is last in `FINS` because saves store finishes by position; `FIN_ORDER` / `FIN[k].r` is the rarity order.
- **12 days of gifts** (js/xmas.js), Dec 25 – Jan 5. Missed days can still be opened until the festival ends.
- Snow, white rooftops and string lights in the city and on the street.

## v24.1 Pack opening, Home and phones

- **Opening a pack:** the foil rips along your finger with a ragged edge, and light spills out in the colour of the best card inside. New card back for every skin: one drawing (art/back.svg) used as a mask and tinted by `--cb-line`. Face-down cards glow by tier.
- **Home** opens on the packs with the Open button on screen. The intro only shows until the first pack, and the tips wait until after it.
- **Phones (640px and under):** one slim top bar, tabs at the bottom (`--tabh` is their height; anything fixed to the bottom should add it).
- Fixed: leaving the street while it was still loading could leave the page stuck. "Best pull" names the finish.

## v25.0 3D cards

- **js/card3d.js** is the engine: plain WebGL2, no libraries. One rounded mesh, one material shader that knows every finish (real light-splitting foil, ice that bends the picture, raised gold), a glow pass, and particles. It lowers its own quality when a device can't keep up.
- **js/view3d.js** puts it in the game. There is one shared canvas (`G3.mount(host, c, fin, opts)`) that moves between the card popup, Inspect and the big reveals. The flat card is always underneath, so it shows while loading and whenever 3D can't run.
- **Entrances** by rarity: Legendary slams down, Mythic burns in, Divine comes through a crack of light, Frost freezes in, other rare finishes spin in. Tapping early jumps to the landing.
- Pictures for 3D load from the same address plus `?3d`. A copy cached by a normal `<img>` has no permission for WebGL and would be refused.
- **Settings → 3D cards** turns it off; `?flat=1` does the same for one visit. `lab/` is the test page.

## v26.0 3D packs

- **js/pack3d.js** is the foil pack: a second scene on the 3D card engine's canvas (`view.scene = Pack3D(view)`), sharing its lamps, glow and quality levels through `view.kit`.
- **The rip** is a height for every x (`line`), filled in as the finger moves, so the torn edge has the path you drew. The strip above it curls away from the rip and flies off once it is through. `pack3()` in js/view3d.js turns touches into rips, turns and card pulls.
- **Printing:** each pack type is drawn on a canvas (`MOTIF`, `printFront`, `printBack`). The bought pack finishes (matte, manga, chrome, gold, prism) are done in the shader.
- The old CSS pack stays in place, hidden, as the layout anchor and as the fallback when 3D is off, unsupported, slow, or lost partway through. Reduced motion uses it too.
- `lab/pack.html?k=dark&skin=gold&n=10` shows a pack by itself.

## v26.1 Save a clip

- **js/clip.js:** `filmClip(card, finish, pack)` replays a pull as a 720 x 1280 video with sound (pack rips, card enters, name and odds, site link) and offers it to share or download. The button is on big reveals and in Inspect. Nothing is uploaded.
- It records H.264 MP4 where the browser can, WebM otherwise. `view.opt.res` fixes the 3D canvas width while filming and `opt.onFrame` copies each frame.

## v27.0 The 3D city

- **js/city3d.js** draws the background. `TOON` is the kit (boxes, blobs, beams, one ink-and-flat-colour shader) and `City3D(canvas)` is the scene. A scene is one buffer and one draw call; the wet road is the same scene drawn upside down under a see-through road.
- `bg.js` asks for the 3D city first and keeps the painted one as the fallback (3D off, no WebGL2, or `?flat=1`). Both return the same `SCENE` handle.
- 30 fps on phones and tablets, resolution drops when a device struggles, one still picture every 1.5 s with reduced motion, and it stops while a pack, clip or arena covers it.

**v27.1:** every object redrawn. `js/cityart.js` paints eight shop fronts and twenty-four windows onto one sheet, and the shader puts them on the walls. Rounded shapes (`puff`, `lathe`, `slab`) live in their own mesh so they can get an outline (the same mesh drawn again, slightly bigger, inside out). `halo` makes soft lights and the pools under them. Detail drops with distance (`N1`, `N2`; closer on phones), and anything past 72 m skips the outline and the reflection.

## v32.4 · Saved clips sway again

- "Save clip" drives the card with `state.gx/gy` (the phone tilt values), since the mouse values no longer move the card.

## v32.3 · Cards only move when you drag them

- The 3D card no longer leans toward the mouse (popup, Inspect, big reveals). The mouse still moves the light; phone tilt still tilts the card.
- Dragging in the card popup works again: the flat card underneath was taking the drag from the 3D one.

## v32.1 · Sets and the Forge in 3D, smoother props

- **Sets** and **The Forge** are 3D rooms now (`lant` and `forge` in `js/rooms3d.js`), so every room is. `lant` gets how full each lantern is (`f`, 0 to 1), and `forge` gets the card spots (`sl`) from `world.js`, so both stay lined up.
- **Kit:** `tube` (one smooth, tapering shape through points: horns, leaves, limbs, flames), `plate` (a curved armor plate around an axis), `toy` (shelf figures). New samurai, plants, controller and shelf figures use them.
- **Layout:** the dojo wins plaque hangs under the deck shelf, room plants stand in the gaps beside the shelves, bottom info cards are wide and low, subtitles have a dark pill, and pop-up messages in rooms and the Tower show at the top.

## v32.0 · The rooms and the Tower in 3D

- **Rooms** (`js/rooms3d.js`, `ROOM3D(canvas)`): dojo, draft hall, arcade, kiosk, your room and the notice board, built with the city's kit on one shared canvas behind the page. Things are placed in the same 1600 x 900 stage pixels as the buttons in `world.js`, plus a depth in metres, so both always line up. `d3: [room, options, { selector: depth }]` in `room()` turns it on. `live` carries what moves: the drum, the bell, the cat's paw, a dummy that was hit. The painted rooms are still there as the fallback (`?flat=1`, the 3D setting off, or no WebGL2). Sets and Forge are still painted.
- **Tower** (`js/tower3d.js`, `TOWER3D(canvas)`): all 50 floors, three themes. 60 tower units = 1 metre, and the landings are 16 m in front of the eye, which is where the cards stand. Sky, light and fog follow the height (`mood`).
- **Engine:** `piece(i, kit)` + `need()` let a tall place be built floor by floor as the camera gets there; a looping street is cut into slices (`band`) so phones only draw what is on screen (about 43% less).

## v31.1 · The street loops again

- `City3D` can repeat a place (`loop`, in metres): the camera keeps going and the buildings are drawn again next to themselves; far things go in the builder `bk`. Buildings in `street3d.js` have all their sides (a box's `'b'` flag leaves out its back, the -z side).

## v31.0 · The street in 3D, and a smoother start

- **Play street in 3D** (`js/street3d.js`, `STREET3D(canvas, PLACES)`): one row of buildings made with the city's kit, seen from across the road. 50 stage pixels = 1 metre at the shop fronts, so the buttons from `world.js` line up. `City3D` takes `def` (a place), `traffic` (cars and people in a fixed-camera scene). Without WebGL2, or with 3D off, the painted street is still used. The 3D street has two ends; the painted one loops.
- **Tower** fills wide screens (scenery mirrored to both sides, `solo` marks what must not repeat) and is painted sharp again.
- **Arcade games** sit on a cabinet on wide screens; **rooms** keep their title beside the buttons and the card off the art.
- **Fights on tall screens**: shots of both fighters swing round so neither leaves the picture.
- **New players**: things unlocked together share one pop-up, the first deck makes itself from your 5 strongest cards, "Use my strongest" in the deck editor, and "Watch two fight" after a pack.

## v30.1 · The right style for the right character

- About 1,800 characters now have a hand-picked style (`js/fightcast.js`), checked series by series; same-name characters are told apart by number (`id`).
- Every script in `index.html` carries `?v=`: **change it together with `APP_VERSION` and `version.json` on each release**. A page that opens with an old copy reloads itself once.

## v30.0 · 27 ways to fight

- **Fourteen new styles** (`js/fightall.js`): blood, arm blades, energy, explosions, earth, light, threads, spear, bow, poison, plants, sound, sports, star power. Five patterns for special moves and four for finishers (`PLAN`, `END`), painted by each style (`LOOK`).
- **Held weapons**: spears, bows and forearm blades. New drawn projectiles: balls, stars, notes, petals.
- **Who fights how**: about 1,200 characters by hand (`js/fightcast.js`), everybody else from their AniList description and the kind of series they are from (`WHO.s` in `js/fightwho.js`). Plain hand-to-hand is now for characters who really fight that way.
- **No more stale files**: fight scripts carry the version number, and the fight tester (`lab/fight.html`) always loads the newest version and shows its number.

## v29.0 · Every fighter is somebody

- **Seven new styles** (13 in all): stretch, beast, water, wind, shadow, blasters, psychic. Each has its own rush, special move, finisher, sounds and look (`js/fightmore.js`). Every style can fight every other.
- **Women and girls have their own body**: build, face, five haircuts and outfit cuts. Who gets it comes from AniList's listed gender (`js/fightwho.js`).
- **Bodies that aren't human**: one shared beast for animals, living armour, and bones under a hood.
- **Sizes**: from the listed height, or age for children. A giant is a giant; hits, camera and distances adjust.
- **Colours**: hair, clothes, accent, skin and eyes are read from the card, ignoring its background. `tint` in `js/fightcast.js` corrects cards that read wrong.
- **The real card art** rises behind a fighter when they power up and when they win.
- `js/fightcast.js` lists who fights how. The fighters stay original shared designs: no signature features of any character are modelled.

## v28.0 3D fights and 3D battle maps

After a battle, the character who did the most damage on each side settle it in a short 3D fight (healing counts half). The winner is whoever won the battle. It is skippable, can be replayed from the result card, and has its own switch in Settings ("3D fights after battles"). Drafts get a "Watch your best fighters settle it" button. No fight when the battle itself was skipped, cinematics are off, 3D is off, or in the Tower.

- **js/fightplay.js** (loaded with the game): `FIGHT.play({ a, b, win, place, moveA, moveB, short, music })`. Picks styles, reads two colours from each card, shows the VS screen, health bars, cut-ins and Skip, and makes the sounds. `BY` lists who fights with what; everyone else is decided by their ratings. Always resolves, also when graphics are lost halfway.
- The rest loads only when a battle starts. **js/fightwork.js** sculpts the fighters in a worker so the battle doesn't stutter.
- **js/fightmake.js:** builds the choreography. Six styles (fire, ice, lightning, magic, sword, no powers); any can fight any other and either can win. A fight is a chain of beats (opening, rush, special, air combo, finisher or clash, last pose), each written once from the acting fighter's side. `seed` picks the order.
- **js/fight3d.js:** the engine: jointed fighters, cloth, sword and ice as solid props, painted effects (`EF`), camera, impact frames. **js/fighter3d.js:** sculpts six outfits, six haircuts and two builds. `BIND` is the rest pose copied from fight3d.js; if `D` or `solve` change there, copy it again. **js/fights.js:** the basic poses.
- The fighters are original models. They take colours from the card, never a character's design; haircuts are picked by card number. The characters appear as their real card art.
- **js/places3d.js:** the rooftop and temple, built with the city's kit through `City3D(cv, { manual: true, place: 'roof' })`. Only what is above y = 0 is mirrored in the floor.
- The battle and draft stages use the same two maps as pictures: `art/{roof,temple}[-snow]-{far,near}.webp`, a far and a near layer rendered ahead of time, so they cost nothing to show and still move in depth. They replace the painted layers in cine.js.
- "Anime timing" (`twos`) holds each drawing at 15 a second; hits always force a fresh one.
- `lab/fight.html` lets you pick any two characters, styles, map and winner.
- Fixed: the street's `.w` style also matched the Victory title, which then covered the reward and buttons after every win.
