# Signal

A small, offline-first prioritization workspace for product managers: capture customer evidence, link it to
opportunities, score them with RICE and plan them on a Now / Next / Later board and an impact-vs-effort matrix.

- **Try it:** https://ottoinator.github.io/signal-demo/app/
- **How it was made:** https://ottoinator.github.io/signal-demo/

Static site, vanilla HTML/CSS/JS. No server, no accounts, no tracking; data stays in your browser
(`localStorage`). The first visit loads fictional sample data you can clear.

Built by AI agents under one owner's direction, following the
[human-agent process](https://github.com/ottoinator/human-agent-process). Not yet tested with real users.

## Run the tests

```sh
tests/run.sh                                                     # local copy, in Docker (Playwright)
SIGNAL_URL=https://ottoinator.github.io/signal-demo/ tests/run.sh # published site
```

The contract the app and tests follow is in [SPEC.md](SPEC.md). Fonts: Newsreader and Inter (SIL Open Font
License, see `assets/fonts/`). Code: MIT.
