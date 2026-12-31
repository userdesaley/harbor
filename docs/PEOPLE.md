# The people of Harbor

Who lives in the harbor, how their stories are told, and how their pictures and figures are made.

## The stories

`js/tales.js` holds seven friends with five chapters each, and one last chapter for everybody. A chapter takes about half a minute.

- Underneath runs one story: the night the lamp went out, forty-one years ago. Everybody holds a piece of it, and nobody knows it all. The list at the top of the file says who knows what.
- The fourth chapter makes a friend who helps the harbor for good. The fifth belongs to the common story. It opens only when the others have told their part: first Ingrid, then Rosa, Tomas, Mia and the Vales, at last Vivian. When all seven are told, a letter from Aunt Marta arrives.
- In a normal game a chapter comes nearly every day, and the letter around day 40 to 50.

### A chapter

```js
{ after: 2,                                   // days since the chapter before
  when: sim => chapter(sim, 'rosa') > 4,      // more conditions, if any
  leaves: ['singing', 'What the narrator says about it'],   // a thing for the collection that stays, if any
  title: 'The Duchess',
  hook: 'The lantern from the wreck ...',     // one sentence on the card, before anybody speaks
  lines: [tomas('She was never a fish. ...'), told('The narrator.'), letter('Text.', 'Who wrote it')],
  options: sim => [O('What you answer', 'What it brings', 'What they say to that', rep(2))] }
```

`lines` and `options` may be functions of the game, so people can remember earlier answers. A chapter needs two or three answers, and none of them may be a trap: the note under each says what it brings. The reply can be one text or several lines.

`js/leads.js` holds one line for every chapter: what a skipper says beforehand. `say` is a rumor, `ride` means that the person is on board. Any skipper may say it, after any trip, so it must not say where the boat has been or whether the skipper is a man or a woman. The rules are in `sim.js`, under `_stories`.

On the screen the card shows only the hook, or the word of the skipper who brought the person. "Meet ..." leads to the quay, and a press on the person opens the conversation (`ui.hear`), which stops the clock and shows one line after the other with the portrait of the speaker. Who calls or writes (`far`) is heard from the card itself. "Put it off" on the card and "Another day" in the talk do it at no cost (`sim.postpone`), and `sim.call` brings them back at once.

### Writing for them

- Short sentences. Two or three to a line, at most 45 words.
- One picture or one joke in each line, and never an explanation of the joke.
- Nobody says what they feel. Tomas counts gulls, Vivian blames the reception.
- Every English text needs a line in `js/he.js`. Write the Hebrew as somebody would say it, not word by word. The game speaks to the player in the plural (אתם), so that it fits everybody. Boats are she (היא).

Check with `node tools/stories.mjs`: it gives every answer in every chapter and looks at texts, saves and the days on which chapters come.

## The portraits

`faces/` holds 41 pictures, 370 KB together: the friends, the man from the bank, the voice on the radio and every skipper. They are renderings of 3D busts in front of pictures of the harbor itself. `js/faces.js` finds the file from the name, for example `faces/nell-quayle.webp`. Somebody without a picture gets `hidden.webp`, an outline in the fog.

To make or change one:

1. Install the tools: `pip install bpy numpy scipy opencv-python pillow`. `bpy` is Blender without its window.
2. Get the free human body: `git clone` [makehuman](https://github.com/makehumancommunity/makehuman) and [mpfb2](https://github.com/makehumancommunity/mpfb2) into one folder, and set `HUMANS` to that folder.
3. In `tools/people`, describe the person in `cast.py` (friends), `crew.py` (skippers) or `extra.py` (Hugo, Walt and Marta): age, skin, lines of the face, hair, clothes, light.
4. Run `python3 make.py size=576 s=64 tomas`. It takes about a minute and writes `faces/tomas.webp`.
5. A new file also needs a line in `sw.js`, so that the game works without internet. `node tools/app.mjs` tells you if you forget it.

`core.py` paints the skin and the eyes, `hair.py` grows and combs hair and beards, `wear.py` sews clothes, hats and glasses, `finish.py` puts the harbor behind the person.

## The figures

`models/people.bin` (130 KB) holds a man, a woman and a child as low meshes, each in two versions: about 2,200 triangles for a camera that is close, 550 for one that is far away. `python3 tools/people/bodies.py` makes the file from the same body.

- Every vertex knows its part (shirt, legs, skin, hair and so on), its limb, and how far it follows the upper and the lower joint. `js/bodies.js` reads the file and can put a figure into a pose that stays.
- `js/folk.js` lets up to sixty people walk, sit, talk and fish. One draw call each for the men, the women and the children: the shader bends hips, knees, shoulders and elbows and picks clothes, hats and hair.
- `js/ships.js` uses the same figures for the people on board.
- If the file cannot be loaded, the harbor is empty but the game runs.

### The residents on the quay

`models/cast/` holds one figure for each resident, about 125 KB each: `<name>.bin` is the shape (4,900 triangles), `<name>.webp` the picture on it. They have the same faces, hair, hats and clothes as the portraits, because they are made from the same description.

`python3 tools/people/figures.py [names ...]` makes them, about two minutes each; it also needs `scikit-image`. It builds the person from head to foot in full detail, with arms that hang, takes pictures of each part from four sides in even light, wraps a light shell around it and lays the pictures on the shell. What a portrait does not show (trousers, boots, skirts, what somebody carries) is described at the end of the file.

`js/residents.js` fetches a figure when somebody is first expected. She walks in from the town or along the dock of her boat, waves, looks at whoever comes close, talks with her hands, and walks off when the story is told. If a file cannot be loaded nobody stands there, and the card opens the story itself.

## Where they come from

The body is the base mesh of [MakeHuman](https://static.makehumancommunity.org/), which is in the public domain (CC0). Hair, clothes, skin and light are made by the scripts in `tools/people`. No picture of a real person was used.
