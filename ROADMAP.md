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
- Feedback board: pin flagged posts to the top of the owner's view; upvotes, with a Top sort (votes and replies) next to Newest
- More Arcade games
- Seasonal cosmetics (card backs and pack skins tied to seasons)
