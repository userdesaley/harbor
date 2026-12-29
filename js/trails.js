// What the skippers come across out there. Each trail is told in three parts on three different days, and each part comes with a boat that returns from the place it happened at.
// One is open at a time. Nothing is lost when nobody goes there: after a few days it goes quiet, and it can begin again later. Texts and small rules only; the rules of time are in sim.js (_trail), what can be seen of it is in props.js.
import { purse } from './tales.js';

const met = who => sim => (sim.s.people[who]?.picks.length || 0) > 0;

/* title: how it is called while it goes on. at: the trip that brings each part. tell: what the skipper says. next: what tomorrow brings, said in the evening after the first and the second part.
   rep: what the end brings in reputation, act: what else. The thing that stays has the key of the trail in FINDS (people.js). */
export const TRAILS = {
  light: { title: 'The light on the water', at: ['isle', 'isle', 'bay'], rep: 2,
    tell: ['There was a light behind the lighthouse. Small, and low on the water. It is on no chart.',
      'It is a lantern on a raft. Somebody fills it every evening. There is a note with it, in a jar: "For whoever is late."',
      'We met her. She is eighty-one and rows out every evening. Her husband was late once. We brought her oil for the whole winter.'],
    next: ['Back to the lighthouse, to see whose light that is.', 'Out into the bay, to ask who fills the lantern.'] },
  dog: { title: 'The dog on the rocks', at: ['isle', 'isle', 'bay'], rep: 3,
    tell: ['There is a dog on the rocks by the lighthouse, and nobody with him. He looked after us the whole way.',
      'He came for the sausage and stayed for the boat. His collar says Captain. Now he sits in the bow and gives orders.',
      'A man on the pier dropped his bicycle and ran. Captain jumped before we had tied up. They had looked for each other since the autumn storm.'],
    next: ['Back to the lighthouse, with a sausage.', 'A round of the bay with Captain in the bow. Somebody must know him.'] },
  piano: { title: 'The thing that played a note', at: ['shoal', 'shoal', 'shoal'], rep: 2,
    tell: ['The net caught on something at Fisher Bank. When we pulled, it played a note.',
      'It is a piano. It stands on the sand, the right way up, as if somebody had only gone to make tea.',
      'We have it on deck! Eleven keys still work. The cook says that this is enough for most songs.'],
    next: ['Back to Fisher Bank, to find out what plays down there.', 'Out to Fisher Bank, with two ropes and a lot of patience.'] },
  umbrellas: { title: 'The yellow crates', at: ['deep', 'deep', 'deep'], rep: 2,
    tell: ['Four yellow crates drifted past us at Deep Grounds. New ones, all the same. Then they were gone.',
      'We got one on board. Twelve yellow umbrellas, and not one of them is wet inside.',
      'That makes forty-eight umbrellas. We gave them to the school. It has not rained since.'],
    next: ['Back to Deep Grounds, before somebody else finds the crates.', 'Out to Deep Grounds, for the other three crates.'] },
  letters: { title: 'The paper boats', at: ['bay', 'bay', 'bay'], rep: 2,
    tell: ['Small paper boats come down the bay in the morning. Seven today, and there is writing on them.',
      'We caught one. It says: "Dear sea, my brother is on a big ship. Please be nice to him. Noa, six years old."',
      'Noa came along. She stood in the bow and told the sea herself. It took a while. Then she said that it had nodded.'],
    next: ['Out into the bay early, to catch a paper boat.', 'Another tour of the bay. A certain Noa should come along.'] },
  singing: { title: 'The singing at Deep Grounds', at: ['deep', 'deep', 'deep'], rep: 2, when: met('tomas'),
    tell: ['Somebody sings out at Deep Grounds. No boat, no radio. One long note, and then another.',
      'It is an old buoy. The wind goes through a hole in it. We listened until the coffee was cold.',
      'Tomas came along and listened with his cap in his hand. It has sung since he was young, he says. Nobody ever asked him about it.'],
    next: ['Back to Deep Grounds, to find out who sings there.', 'Once more to Deep Grounds. Tomas wants to hear it too.'] },
  flashes: { title: 'Three short, one long', at: ['isle', 'isle', 'isle'], rep: 1, act: sim => sim.addSea('isle', 1),
    tell: ['Somebody flashes at us from the rocks at the lighthouse. Three short, one long. Nobody on board knows what it means.',
      'We flashed back with the tea tray. Now it comes from five places at once.',
      'It is a school class with lunch boxes. They wanted to know if anybody out here can see them. We can.'],
    next: ['Back to the lighthouse, this time with a mirror.', 'Once more past the lighthouse, close to the rocks.'] },
  seals: { title: 'The seal that came along', at: ['shoal', 'shoal', 'shoal'], rep: 1, act: sim => sim.addSea('bay', 1),
    tell: ['A young seal has followed us all the way from Fisher Bank. It is interested in our boots.',
      'It was there again, and it has told somebody. Two seals now, and three boots gone.',
      'They accepted the herring. We got two boots back. The third one is a matter of principle.'],
    next: ['Out to Fisher Bank. Better take a second pair of boots.', 'Fisher Bank once more, with a bucket of herring to make peace.'] },
  garden: { title: 'The garden on Palm Cay', at: ['cove', 'cove', 'cove'], rep: 2, act: sim => sim.earn('other', purse(sim) * 0.5, 'A table on Palm Cay', {}, false),
    tell: ['Somebody waters the palms on Palm Cay. There are footprints, and a blue watering can.',
      'We left a loaf of bread beside the can. When we came back from our swim, there were six tomatoes in its place.',
      'She used to cook in a palace, and she is not going back. She wants bread, salt, and somebody who plays chess on Sundays.'],
    next: ['Back to Palm Cay, with a loaf of bread as a greeting.', 'Palm Cay again. This time with salt.'] },
  mail: { title: 'The letter box in the surf', at: ['gull', 'gull', 'gull'], rep: 3,
    tell: ['There is a letter box off Gull Island, on a pole in the surf. It is full to the top.',
      'All the letters are for the same man: "The keeper, Gull Island." The newest one is thirty years old.',
      'He is ninety-two, and he lives two streets from your harbor. He read the first letter twice. There is no hurry with the rest, he says.'],
    next: ['Back to Gull Island, to see who gets mail there.', 'The ferry takes the letters along. Somebody on the quay knows the man.'] },
  chair: { title: 'The numbers on the wreck', at: ['salvage', 'salvage', 'salvage'], rep: 1, when: met('rosa'), act: sim => sim.earn('other', purse(sim), 'Rosa pays for the silence', {}, false),
    tell: ['There are numbers scratched into the rail of the old wreck. They look like a position.',
      'We went there. Nothing. Only a rock with a very good view, and a folding chair on it.',
      'It is Rosa\u2019s chair. A treasure hunter has a right to a day off, she says, and we have never seen it.'],
    next: ['Out with the tug, to the position from the wreck.', 'Back to the rock with the chair. Somebody has to come for it.'] },
};

// Where one can look at it, clear of the lanes (tools/offshore.mjs), and how the view stands to it: distance, height and side.
// float: rides the waves. to: stands on the first dry ground on the way to this point.
export const PLACES = {
  light: { x: 128, z: 482, float: 1, dist: 24, pitch: .16, yaw: -.5 }, dog: { x: 196, z: 506, to: [210, 430], dist: 15, pitch: .14, yaw: .25 }, flashes: { x: 232, z: 506, to: [210, 430], dist: 34, pitch: .16, yaw: .3 },
  piano: { x: 100, z: 349, float: 1, dist: 22, pitch: .2, yaw: .35 }, seals: { x: 100, z: 349, float: 1, dist: 12.5, pitch: .16, yaw: .35 }, letters: { x: -22, z: 268, float: 1, dist: 16, pitch: .3, yaw: .15 },
  umbrellas: { x: -548, z: 604, float: 1, dist: 24, pitch: .2, yaw: -.3 }, singing: { x: -548, z: 604, float: 1, dist: 24, pitch: .14, yaw: -.3 },
  garden: { x: -413, z: 459, to: [-455, 400], dist: 19, pitch: .22, yaw: .75 }, mail: { x: 388, z: 662, dist: 20, pitch: .13, yaw: -.9 }, chair: { x: -590, z: 612, dist: 24, pitch: .16, yaw: -.42 },
};
