# Bellwake card builder

Make a card for Bellwake, browse the collection and try out decks.

- **Make a card:** fill in the form and press Save card. The team gets it for review.
- **Patch notes:** what is new, one dated entry for each update. `notes.js` is written by the game's tool as well.
- **Collection and decks:** the same book as in the game. Decks last while the page is open.

It is a plain website with no build step: GitHub Pages serves these files as they are. `inbox.js` says where saved cards go. `cards.js`, `book.js`, `press.js`, `letters.js`, `paint.js`, `faces/` and `maker/` come from the game and are written by its tool. The fonts are under the Open Font License, in `fonts/`.
