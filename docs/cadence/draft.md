# Cadence case study: drafts

Copy for src/content/work/cadence.mdx, drafted in Nahuel's voice and
approved piece by piece. Sources: the game's repo (ndelias/puzzle-game,
PRs #1 to #5) and Nahuel's account of the playtest with about 10 people.

## Approved

**Opening paragraph** (2026-12-08):
I built Cadence to see how people react to UI. A game is the fastest way I know to find out. The most successful games are simple, easy to understand, and winnable, so when players get stuck or quit, it's usually the design.

**Label:** Work, Shipped. Weight 2 (vers1ons and Vera hold the two weight 1 slots).

**Decision** (approved 2026-12-08):
- Why: A daily game has to fit into someone's day. If it takes more than five to ten minutes, or can't be won, people click away.
- Chose: Make the daily short and winnable. I tested each change on its own, across about 60 games with 10 testers, and kept what won more games. The daily went from 4×4 to 3×3, shapes stay up longer at the start, and placing one takes two taps instead of three.
- Rejected: The harder daily I built first. Players who failed it dropped to Easy, a 3×3 grid, and won about 70% of the games there.
- Cost: Less of a challenge for people who want one. Hard and Expert are still there as optional puzzles, and they don't touch the streak.

**Tagline** (approved 2026-12-08): A daily memory game. Watch the pattern, finish before your coffee cools.

**Not on the page as a claim:** that it improves memory and cognition. At most, a next step to find out.

**Body sections** (approved 2026-12-08 unless marked):

1. Why I built it. "A game shows how people react to UI."
   The approved opening paragraph.

2. How it plays. "Watch, then repeat."
   Symbols light up on a grid, one at a time. You repeat them in order. Tap the square, then the symbol. Get a round right and the pattern grows by two. You have four lives and one hint. Everyone gets the same daily puzzle, and optional games on Easy, Medium, Hard, and Expert don't touch your streak.

3. Testing. "Ten people, about 60 games."
   I sent Cadence to about 10 people and changed one thing at a time, keeping whatever won more games. Players who failed the daily, then on a 4×4 grid, dropped to Easy and won about 70% of the games there. So the daily became 3×3, and every other level got smaller too.

   Showing each shape longer in the first rounds won about 10% more games. Placing a shape used to take three taps, the square, then the shape, then the colour. One panel with every shape in every colour made it two taps, and that won about 5% more. Testers also wanted less to read, so I cut most of the text.

   Lives came last. Many players ran out around the third round, and one told me, "If I had one more life, I think I could have passed it." So I went from three lives to four, and more games were won. Connections, from NYT Games, gives you four mistakes too.

4. Design. "Simple like NYT Games, with its own identity."
   I took inspiration from NYT Games, where every game is simple and easy to pick up. Cadence keeps that simplicity, with a design identity of its own. A black page, flat colour tiles, mono type, and the game's shapes drawn as small characters that blink, wink, and glance. The characters made it feel kinder and friendlier to testers.

5. Under the hood. "The same puzzle for everyone, with no server."
   Every daily is built from the date. The game turns today's date into a number, and that number picks the symbols and the squares. So everyone who plays on the same day gets the same puzzle, and there's no server to run. Your streak and stats stay in your browser.

   The rules live apart from the screens, in one small piece of code that decides what happens at each step: watching, repeating, a mistake, a round won, the game won or lost. The screens only pass it taps. Every setting, from grid size to how long a shape stays up, is one number in one file, so during testing each change was a one-line edit. 20 tests check the rules on every change.

6. What's next. "What's next."
   Next is storage. Today everything lives in the player's browser. A database with a table of players would let people keep their streak across devices, and let me see how play changes over weeks, including whether people who play every day get better at it.

   After that, a library of four or five games. Each one goes through the same loop as Cadence. Playtest it, change one thing at a time, keep what wins more games, and then put it in front of more people.

**Meta** (approved): role 'Solo: design, engineering, and playtesting' · stack React, TypeScript, Vite, Vercel · dates.start 2026-12 · links.live https://cadence-game-eight.vercel.app (repo private, no repo link) · short 'daily memory game'.

All copy approved 2026-12-08. Next: cover, poster, still, and reel.

## Waiting on Nahuel

**Card line:** daily memory game

**Playtest numbers** (his, confirmed 2026-12-08 as out of games played): about 60 games by about 10 testers. Players who failed the 4×4 daily or Hard dropped to the 3×3 Easy and won about 70% of games there, so the daily became 3×3. Showing shapes longer at the start won about 10% more games; two taps instead of three about 5% more. Each change tested on its own. Still open: the exact setup (the page describes it only as he confirms it).

## Screens (phone gallery, after Design), drafts for approval

Intro: The game on a phone, from home to the end of a daily. Click any screen to see it full size.

1. Home, the daily and four levels to play more
2. The question mark, help and what's coming
3. How to play, in five lines
4. A round cleared, and a nudge for the next
5. The end of the daily, every round at a glance
6. Statistics, streaks and best runs

Captured from one real daily played through on 2026-12-08 (390×844 at 3x, dark). Stats show 1 played because that was the only game in that browser.

## Before and after (comparisons, after Testing, replacing the two-taps figure), drafts for approval

Label: Before and after. Intro: An early build and the game today, at the same moments.
Before = the PR #2 build (Dec 4), now = PR #5 (Dec 7), both run locally and captured at the same moments.

1. The daily. The daily started on a 4×4 grid with three lives. Players who failed it dropped to Easy and won about 70% of the games there, and many ran out of lives around the third round. Now it's 3×3 with four lives.
2. Placing a symbol. It took three taps, the square, then the shape, then the colour. One panel with every shape in every colour made it two, and that won about 5% more games.
3. Home. Testers wanted less to read, so the rules moved behind the question mark. Flat tiles, mono type, and shapes drawn as small characters gave Cadence its own look, and testers found it kinder and friendlier.
