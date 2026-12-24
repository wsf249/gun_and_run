# Gun and Run

![An armored car with its squad, and the name of the game](public/icons/share.png)

A browser game for phones, played with one thumb. Steer an armored car down a wasteland highway, pick the gates that grow the squad running beside it, and shoot crates open for powers. Ten stages with elites and a final boss, five cars, 23 powers, an endless road and a one-minute sprint.

**Play:** <https://wsf249.github.io/gun_and_run/>. Drag to steer, or use the arrow keys. It can be added to the home screen and then runs full screen, and after the first visit it also works without a connection. Progress stays in the browser it was played in.

## Run it yourself

Needs Node 22.

```bash
npm install
npm run dev      # play at the address it prints
npm test
npm run build    # type check and build into dist/
```

## Find your way

- How it is built, all commands and links that jump anywhere in the game: [`AGENTS.md`](AGENTS.md)
- Code rules: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); what v0.1 contains and why: [`docs/V0_1_PLAN.md`](docs/V0_1_PLAN.md); what is left: [`TODO.md`](TODO.md)
- Every car, power, enemy and stage with its numbers: [the wiki](docs/wiki/README.md); how they were balanced: [`STATS.md`](STATS.md)
- Putting it online: [`GITHUB_PAGES.md`](GITHUB_PAGES.md)

Made with TypeScript, [Phaser](https://phaser.io) and Vite. Art and sounds are made in code. The font is Russo One by Jovanny Lemonad, under the SIL Open Font License ([licence](public/assets/fonts/OFL.txt)).
