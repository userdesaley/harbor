// What the skippers hear and see of the people of the town before those people come themselves: one line for every chapter of tales.js, in the same order. Texts only; when they are told is in sim.js, under _stories().
//   say:  a rumor. Some hours later, or the next morning, the person stands on the quay (or calls, or writes).
//   ride: the person is on board and gets off here.
// Any skipper may say it, after any trip: no line speaks of the skipper, and none says where the boat has been.
export const LEADS = {
  tomas: [
    { say: 'There is an old man at the end of the pier. He watched us tie up, shook his head, and wrote something down.' },
    { say: 'An old buoy sings out there when the wind is right. One long note. We told Tomas about it, and he had to sit down.' },
    { ride: 'Tomas came out with us today. He looked at our chart and laughed. Now he wants to talk to you, and nobody else may hear it.' },
    { say: 'Tomas caught our rope when we came in. He tied it perfectly. Then he held on to it for a while, as if we might leave without him.' },
    { say: 'When we went out, Tomas was sitting next to that old lantern. Now we are back, and he is still sitting there.' },
  ],
  mia: [
    { say: 'Somebody flashed at us from the quay with a lunch box. Three short, one long. I could not see who it was. Somebody small.' },
    { say: 'Paper boats came towards us from the quay. Seven of them, and on every one there is a question. I could not answer a single one.' },
    { say: 'Mia sat on the quay and drew us when we came in. I had to hold still for ten minutes, with the rope in my hand.' },
    { say: 'Twelve children in twelve tiny boats were out there today, and one whistle. Mia stood on the quay and watched until the last boat was in.' },
    { say: 'Last night the lamp went on before it was even dark. I believe that Mia is practising.' },
  ],
  ingrid: [
    { say: 'When we came in, a woman was lying on the pier with one ear to the planks. She asked if we could arrive more quietly.' },
    { ride: 'Ingrid was with us when something very big breathed next to the boat. She jumped ashore before we had tied up. One shoe fell into the water.' },
    { say: 'An old net is drifting out by Palm Cay, as long as a street. We went around it. I only hope that everybody does.' },
    { ride: 'I have Ingrid on board. She has had her headphones on the whole way, and she is crying. I think it is the good kind.' },
    { ride: 'Ingrid came back with us. She has listened to the water all night. Speak quietly, please. She says that the sea is knocking.' },
  ],
  vales: [
    { ride: 'A sailing boat asked us the way to Port Verran, and then followed us in. Two people are steering her. Both at the same time.' },
    { say: 'The Second Wind overtook us. He pointed to the left, she pointed to the right, and both of them waved.' },
    { ride: 'Henry Vale is on board, without Odette. He asked us what day it is. We told him, and he went white.' },
    { say: 'We met the Second Wind in a strange port. They send their love, and they asked twice how your coffee is.' },
    { ride: 'The Second Wind has followed us in. They are arguing about a light that they saw once. It must be an old argument, both know it by heart.' },
  ],
  bruno: [
    { say: 'A big dog ran along the shore next to us. After the dog came a cook, and after the cook came a wheel. It smelled wonderful.' },
    { ride: 'Bruno came back from Verran with us. He has a poster under his arm, and he has ironed his apron on our engine.' },
    { say: 'We had soup at Blackwater. Fennel, orange peel, four dollars a bowl. Somehow I knew it. I told Bruno, and he went very red.' },
    { say: 'Bruno asks every crew how much we eat. Not roughly. In bowls. And he wants to know how long the quay is.' },
    { say: 'The soup cart is closed today. Bruno sits next to it, holds a sheet of paper up to the light, and is quiet. I have never heard him be quiet.' },
  ],
  vivian: [
    { say: 'At Blackwater they wanted to know your name. A woman in a black jacket wrote it down, and underlined it twice.' },
    { say: 'The black yacht went around us twice today, very close. Somebody on deck was holding a stopwatch.' },
    { say: 'All night there was light in one window at Blackwater, right at the top. Everybody there says that she does not sleep.' },
    { say: 'Vivian Black asked us for your address. She did it herself, on the radio, and she said please.' },
    { say: 'The black yacht lies outside the breakwater without lights. Vivian sits on deck and reads the same sheet of paper again and again.' },
  ],
  rosa: [
    { ride: 'I have somebody on board who paid for the trip with a wet map. A bad knee, a very good story. She gets off here.' },
    { ride: 'We pulled Rosa out of the water. She is frozen stiff, and she complains that we came too early.' },
    { say: 'Rosa came up next to us, held on to the rail and laughed for a whole minute. Then she went down again. I know nothing more.' },
    { say: 'Far out there a folding chair stands on a rock, with a very good view. Rosa was sitting in it. She looked like somebody who says goodbye.' },
    { ride: 'Rosa is on board. She is holding something in a blanket, and nobody may carry it for her. We sailed as slowly as we could.' },
  ],
  marta: [
    { ride: 'The man from the bank came over with us. He did not count anything the whole way. He only held on to an envelope, with both hands.' },
  ],
};
// What the skipper says before this chapter: { text, ride }.
export const leadOf = (who, step) => { const L = LEADS[who]?.[step]; return L ? { text: L.ride || L.say, ride: !!L.ride } : null; };
