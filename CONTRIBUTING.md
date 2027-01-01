# Helping with Harbor

Thank you for playing. You can write in English or Hebrew.

## You found a problem

[Open an issue](https://github.com/userdesaley/harbor/issues/new/choose) and say what you did, what you saw, and on which device. A picture helps a lot.

## You have an idea

Open an issue for that too. Good ideas for Harbor have three things in common:

- **They have a purpose.** The player gets a new choice, or an old one gets better.
- **They stay light.** Harbor is a game to think in, not one to study.
- **They keep it fun.** People, surprises and a harbor that lives matter as much as numbers.

## You want to change the code

Harbor is not open source: [all rights are reserved](LICENSE.md). You may change a copy only to prepare a change for this repository.

Please open an issue first, so that we can talk about it before you spend time on it. Then:

1. Read [Working on Harbor](docs/DEVELOPING.md). It says what is in which file.
2. Keep to plain JavaScript modules, without a build step or new libraries.
3. Write short, simple sentences for the player. Every new English text needs a Hebrew line in `js/he.js`.
4. A new file that the game loads also needs a line in `sw.js`, and a changed rule needs a change in `docs/RULES.md`.
5. Old saves must keep working.
6. Run the checks. GitHub runs them too:

```sh
node tools/app.mjs
node tools/bots.mjs check
node tools/stories.mjs
node tools/words.mjs
```
