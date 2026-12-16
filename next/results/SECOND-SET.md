# Result layouts 11–20

These are standalone visual mockups, not a change to the playable game.
They reuse the first collection's real level and recorded histogram
snapshot. The three illustrative player outcomes are selectable; they
are not new player submissions. Navigation and Share are presentation
controls only, inherited from the gallery scaffold.

11. Neon ticket — award above a punched picture/statistics stub.
12. Satellites — medal with three round stat satellites.
13. Reward tiles — asymmetric award, picture, stats and records tiles.
14. Aurora banner — a broad pink/cyan reward field.
15. The debrief — split medal/verdict above a ruled score ledger.
16. The threshold — a rounded cyan doorway around the result.
17. A bright finish — a still neon star field and grouped score panel.
18. Victory ribbon — a medal bridging a horizontal cyan band.
19. Keepsake — a continuous softly coloured capsule.
20. Luminous glass — a luminous card with grouped run details.

## Information preserved

Read against design/neon-game/receipt.js: completion title, earned
medal, start-to-target picture pair, moves, time and undos; previous
best medal when better; designer-only optimum; a newly opened picture
on first clear; shared/own histogram with the run's column marked;
Next, Retry, Levels (the game's Back) and Share/status.
The scaffold also shows the numeric previous best. No optimum is shown
unless the explicit designer reveal is present.

## Verification

- qa.py: 11–20, all three outcomes at 393×851 DPR 2; screenshot review,
  no console errors, no text off-screen, all action targets >=48 px.
- qa-second.py: actual pointer clicks on every outcome toggle at
  393×851 and 1280×800; normal visits hide the optimum; gallery has
  twenty complete tiles and exactly one iframe at top/middle/bottom.
- The ticket's picture spacing was increased after screenshot review.
- Entrance uses the scaffold's bounded stagger (<=800 ms); decoration
  itself is still. No new per-frame effect or additional WebGL context.

Use a free CDP port for independent QA. Port 9371 is also used by
other gallery workers; attaching to it can silently test their tab.
qa-second.py allocates its own port and terminates its browser.
