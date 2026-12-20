/* Nickname packs so people remember who's who. Each entry: [name, emoji]. Keep at least 12 per pack. */
AATAA.data.packs = {
  avengers: { label: 'Avengers', icon: '🦸', names: [
    ['Hulk','💚'],['Thor','⚡'],['Iron Man','🤖'],['Cap','🛡️'],['Widow','🕷️'],['Hawkeye','🏹'],
    ['Strange','🔮'],['Loki','🐍'],['Spidey','🕸️'],['Panther','🐾'],['Wanda','🔴'],['Vision','🟡'] ] },
  fruits: { label: 'Fruits', icon: '🍓', names: [
    ['Mango','🥭'],['Banana','🍌'],['Apple','🍎'],['Grapes','🍇'],['Papaya','🧡'],['Kiwi','🥝'],
    ['Cherry','🍒'],['Melon','🍉'],['Pineapple','🍍'],['Lemon','🍋'],['Peach','🍑'],['Coconut','🥥'] ] },
  snacks: { label: 'Desi snacks', icon: '🥟', names: [
    ['Samosa','🥟'],['Jalebi','🍥'],['Dosa','🥞'],['Pani Puri','🫓'],['Momo','🥡'],['Biryani','🍛'],
    ['Maggi','🍜'],['Pakora','🧆'],['Idli','⚪'],['Chai','☕'],['Vada Pav','🍔'],['Kulfi','🍦'] ] },
  animals: { label: 'Animals', icon: '🦁', names: [
    ['Lion','🦁'],['Panda','🐼'],['Fox','🦊'],['Koala','🐨'],['Tiger','🐯'],['Penguin','🐧'],
    ['Monkey','🐵'],['Owl','🦉'],['Dolphin','🐬'],['Frog','🐸'],['Unicorn','🦄'],['Dragon','🐲'] ] },
  // unlocked by the crew's level (lv): the lock shows in setup until then
  memes: { label: 'Memes', icon: '😂', lv: 3, names: [
    ['Doge','🐕'],['Cheems','🐶'],['Stonks','📈'],['NPC','🤖'],['Sigma','😎'],['Bruh','🤦'],
    ['Drip','💧'],['Rizzler','😏'],['Yeet','🚀'],['Sus','🔴'],['Poggers','🎮'],['Vibes','✨'] ] },
  space: { label: 'Space', icon: '🚀', lv: 6, names: [
    ['Comet','☄️'],['Nova','🌟'],['Saturn','🪐'],['Rocket','🛸'],['Alien','👽'],['Eclipse','🌑'],
    ['Galaxy','🌌'],['Meteor','💫'],['Astro','🧑‍🚀'],['Sun','☀️'],['Moon','🌙'],['Satellite','🛰️'] ] }
};
