# Moving Harbor to Godot: the plan

Written 26 December 2026. Nothing has been rebuilt. The browser game stays as it is and remains the reference until the Godot version can do everything it does.

## Decisions

| Question | Recommendation | Why |
|---|---|---|
| Which store first? | Steam on Windows, then Android, then iPhone | You can build and test on your own PC. iPhone builds need a Mac. |
| Which version? | The newest stable Godot 4 on the day we start, then stay on it | 4.8 was reported stable on 10 December 2026. Confirm on godotengine.org. |
| Which language? | GDScript | The best documented choice, and the safer one for phones. C# support on phones has been less mature. |
| Which renderer? | Try "Mobile" first, "Compatibility" as the fallback | One look for PC and phones. Stage 1 measures both on your PC. |
| Old saves? | Do not carry them over | The game is not released, so nobody loses anything but test harbors. |

## What moves, and how

| Part | Today | In Godot |
|---|---|---|
| Rules, prices, boat routes, story, texts | about 2,550 lines, no graphics code in them | Translate. Texts and prices become data files. Lowest risk. |
| 3D scenery, boats, water, sky, effects | about 2,650 lines, all shapes made in code | Do not translate line by line. Export the present shapes as model files to start with, then replace them with better models. Water and sky are made again with Godot's own tools. |
| Panels and buttons | about 1,000 lines plus the style sheet | Make again, designed for a phone screen from the start. The biggest single job. |
| Steering | works without graphics | Translate. Add proper touch controls and gamepad. |
| Camera, input, sound | about 530 lines | Make again. Sounds are generated in code now; use recorded sounds. |

## Stages

Each stage ends with something you can try and a decision to go on or stop.

1. **Small test.** One dock, Sandpiper, water, one trip steered by you. Run it on your PC and on one Android phone.
   *Go on if* it holds 60 fps on the PC and 30 fps on the phone, and steering feels at least as good as in the browser.
2. **The rules.** Translate them without any picture. Record complete games from the browser version and play the same choices in Godot.
   *Go on if* money, days and events come out the same.
3. **The beginning.** The whole "From nothing" story, playable from the letter to hiring Nell, with new panels.
   *Go on if* five people who do not know the game finish it and want to continue.
4. **The full game.** All boats, buildings, contracts, locals and sights.
5. **Better looks and sound.** New models, animated people, music.
6. **Steam release.** Store page, demo, achievements, cloud saves.
7. **Phones.** Smaller texts and panels, battery use, then the stores.

Stage 3 is a good moment for a Steam page and a demo, because the beginning is the strongest part of the game.

## Before stage 1

- **Play the new beginning in the browser.** Changing the story, prices or steering is much cheaper now than after the move.
- **Finish the open checks there:** docking on screen, the scenes after Mia's trip, and the balance with the $7,000 loan.
- **Stop adding big features** to the browser version once stage 2 starts, or everything is built twice.
- **Choose a real name.** "Harbor" is a placeholder and too common to be found in a store. Check that the new name is free.
- **Give the game its own repository.** It now sits uncommitted inside the web server's folder, whose history contains private key files. It must not be published from there.

## Store costs and rules

Check these again before paying anything.

| Store | Cost | Rules that affect the plan |
|---|---|---|
| Steam | $100 per game | A public "coming soon" page for at least two weeks before release. |
| Google Play | $25 once | New personal accounts need a closed test with at least 12 testers for 14 days in a row. |
| Apple | $99 per year | A Mac with Xcode is needed to build. |

Steam also asks about AI content that players see or hear. Much of the story text and the art was made with AI, so expect to declare it.

## Main risks

- **Panels on a phone.** The game shows a lot of information. If it does not fit, phones need a simpler version.
- **Water and shadows on weak phones.** Stage 1 measures this before the big work starts.
- **Your PC has 8 GB of memory.** Godot should run well, but large textures and many open programs will be slow.
- **Losing momentum.** Most of stages 2 to 4 rebuilds what already exists. That is why the beginning comes before the full game.

## Sources

- [Godot download archive](https://godotengine.org/download/archive/) and [system requirements](https://docs.godotengine.org/en/4.8/about/system_requirements.html)
- [Steam Direct](https://partner.steamgames.com/steamdirect) and [the app fee](https://partner.steamgames.com/doc/gettingstarted/appfee)
- [Google Play testing rules](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Apple memberships](https://developer.apple.com/support/compare-memberships)
- [Steam's AI disclosure form, PC Gamer](https://www.pcgamer.com/software/ai/steam-updates-ai-disclosure-form-to-specify-that-its-focused-on-ai-generated-content-that-is-consumed-by-players-not-efficiency-tools-used-behind-the-scenes/)

The language, renderer and Mac advice comes from general knowledge of Godot, not from these pages.
