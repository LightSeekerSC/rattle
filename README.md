# Rattle

Practice for Boggle-style games. Find words in a grid of letter cubes, then see every word you missed, where on the board the words were, and what to work on. It is a web app you add to your home screen, free and without an account. Games stay on your phone, and it works without a signal.

Not made by or connected with Netflix, Hasbro or Mattel.

## Play

- **Round:** 4×4, 5×5 or 6×6, from 30 seconds to 3 minutes or no limit, shortest word 3 to 6 letters. These are the grids and times Boggle Party offers, with the same points: 3 letters is 1 point and each extra letter adds 1. Wrong words cost nothing.
- **Computer players:** up to three. As in Party Mode, a word nobody else found counts double. They are simulated: they pick common, short words first, at a set pace.
- **Survival:** start with 45 seconds; each word adds 2 seconds per point. Netflix doesn't publish its numbers, so these are our own.
- **Daily:** one 4×4 board a day, 90 seconds, one try.

Swipe across letters, tap them one at a time (tap the last one again to enter), or type on a keyboard.

## After a round

- **Coach:** up to three pieces of advice, picked by how many points each would have been worth and by your last 10 games. Tap an example to see it on the board. "Practice this" starts a round set up for that skill, and the next result says whether it improved.
- **Words:** the best words, then every word, with yours in yellow.
- **Map:** how many words use each letter: all words, yours, missed, and where words start. Tap a letter to list its words.

"Everyday words" are ones most people use, so advice isn't about words nobody knows.

## Install it on a phone

Add `#install` to the link to open the install steps. On Android use Chrome, on iPhone use Safari.

## Work on it

`npm start`, then open http://localhost:8080/rattle/. `npm test` runs the tests.

Every push to `main` publishes the `app` folder to GitHub Pages (one-time setup: Settings > Pages > Source: GitHub Actions). After editing any app file, raise the version number in both `sw.js` (`VERSION`) and `app.js` (`APP`), so installed copies update. A test checks that they match.

`board.js` deals boards and finds every word, `game.js` holds the rules, `coach.js` turns a game into advice, `words.js` reads the dictionary, `store.js` saves games, and `app.js` draws the screens. `scripts/make-words.py` and `scripts/make-often.mjs` rebuild `words.txt`.

## Credits

Words: ENABLE (public domain), with newer words added. Familiarity: [wordfreq](https://github.com/rspeer/wordfreq) by Robyn Speer and [SCOWL](http://wordlist.aspell.net) by Kevin Atkinson; `app/words.txt` is therefore shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Letter cubes: [pf-boggle](https://github.com/pillowfication/pf-boggle) (MIT). Typeface: [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), SIL OFL 1.1. Full texts are in [app/licenses.txt](app/licenses.txt).
