# Adneck landing page

Built from the Figma frame "Midnight Studio v6". All motion lives in two scripts. With reduced motion switched on, or without JavaScript, the page shows its finished state.

Run it: `node server.js`, then open http://localhost:4190

- `index.html`: the page, with sections numbered like the Figma layers (01 Navigation to 11 Footer)
- `styles.css`: all styles, in the same order. `--gap` at the top is the 140 px section spacing.
- `ask.js`: the six animated tabs. `TIME` at the top sets the pace of all six at once, `START_AT` is how much of the section must be on screen before it starts.
- `motion.js`: everything else that moves: hero connectors, the three "How it works" cards, the goal chat, the icons in the tools grid, the closing blocks, the button hover, the Monthly/Yearly switch, the questions and the copy button. `PACE` at the top sets the speeds, `T` in the goal part lists its moments in seconds.
- `assets/`: logos, icons and line art
- Fonts load from Google Fonts: Geist, Geist Mono, Hedvig Letters Serif

To freeze a moment, type `adneckAsk.seek(3, 3.5)` in the browser console (tab 0 to 5, then seconds). `adneckAsk.play()` continues.

Same for the other sections: `adneckMotion.goal.seek(12)`. Names: `hero`, `fan`, `switches`, `talk`, `goal`. Reload the page to let them run again.
