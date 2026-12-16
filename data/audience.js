/* Prompts written for a specific kind of crowd. Added on top of the base decks.
   a = audiences the item is for, m = minimum age tier (1 = 18+), d = 1 means "Deep talk" (real, personal, still mild).
   WYR items are [optionA, optionB, minAge, audiences, deep]. Nothing here is explicit; "deep" means honest, not spicy. */
(function () {
  var D = AATAA.data;
  function add(arr, items) { Array.prototype.push.apply(arr, items); }
  function mk(items, a, extra) {
    return items.map(function (t) { var o = { t: t, a: a }; if (extra) for (var k in extra) o[k] = extra[k]; return o; });
  }
  function deep(items, a, m) { return items.map(function (t) { var o = { t: t, a: a, d: 1 }; if (m) o.m = m; return o; }); }
  var F = ['friends'], FAM = ['family'], STR = ['strangers'], COL = ['colleagues'], KID = ['kids'], STRCOL = ['strangers', 'colleagues'];

  /* ---------- Truth or Dare ---------- */
  add(D.tod.truths, deep([
    "What's something you're proud of that you've never told anyone here?",
    "What's one thing about you that this group doesn't know?",
    "What do you think people get wrong about you?",
    "Which friend here have you felt closest to, and when?",
    "When was the last time you felt truly happy, and what were you doing?",
    "What's the best advice you've ignored?",
    "What's one thing you'd tell your 15-year-old self?",
    "What's a goal you haven't told many people about?",
    "What's the kindest thing a friend has ever done for you?",
    "What's a compliment you secretly keep replaying?",
    "Which of us would you call at 3 am in an emergency, and why?",
    "What's something you're grateful for but rarely say out loud?",
    "What does a perfect day look like for you five years from now?",
    "What's a habit you want to break and haven't managed to?",
    "What's something you're jealous of in someone here, in a friendly way?",
    "What's something someone in this room did that you've never forgotten, in a good way?"
  ], F));
  add(D.tod.truths, deep([
    "What's been the hardest part of this year so far?",
    "What's something you wish you'd said to someone but never did? No names needed.",
    "What's a decision you still think about?",
    "What's something you're pretending to be fine about?",
    "What's one thing you'd change about how you spent your last year?",
    "What's an insecurity you've mostly made peace with?",
    "What's a worry that keeps you up at night?",
    "What do you want to be remembered for?",
    "What's a friendship that faded, and do you miss it?",
    "What's the biggest risk you've taken, and was it worth it?",
    "What's something you've changed your mind about in the last two years?",
    "What's one thing that annoys you about this group? Say it kindly.",
    "When did you last cry, and what was it about?",
    "What's something you're afraid you'll never get to do?",
    "What's the most important lesson a mistake has taught you?",
    "Who do you want to make proud, and are you on the way?"
  ], F, 1));
  add(D.tod.dares, deep([
    "Tell the group one thing you appreciate about each person here.",
    "Say something honest and kind to the person on your right that you've never said before.",
    "Give each person here a genuine, specific compliment.",
    "Tell the story behind your favourite photo on your phone. Show it only if you want to.",
    "Tell your life story in exactly one minute.",
    "Let the group ask you any three questions. You can pass on one."
  ], F));

  add(D.tod.truths, mk([
    "What's your favourite memory of this family together?",
    "What's a family tradition you love?",
    "What did you think was cool about your parents when you were little?",
    "What's the funniest thing that ever happened at a family function?",
    "Who in the family do you take after, and in what way?",
    "What's a recipe from home you'd never want to lose?",
    "What's something you've always wanted to ask an elder in the family?",
    "What was a family rule you found unfair as a kid? Do you understand it now?",
    "What was your favourite family trip?",
    "What's a family story that gets told at every get-together?",
    "What's the best advice a family member ever gave you?",
    "What do you want to thank someone in this room for?"
  ], FAM));
  add(D.tod.dares, mk([
    "Do your best impression of a family member. The group guesses who.",
    "Tell a childhood story in 30 seconds like a movie trailer.",
    "Sing a line from the family's favourite film song.",
    "Say one thing you love about every person here."
  ], FAM));

  add(D.tod.truths, mk([
    "What's the best trip you've ever taken?",
    "What's a skill you'd love to learn this year?",
    "What's the best thing you've eaten recently?",
    "Where are you from, and what's one thing everyone should know about it?",
    "What's something small that made your week better?",
    "What's a song you never get tired of?",
    "What's a hobby you could talk about for an hour?",
    "What's the best advice you've ever received?",
    "What was your first job, and what did it teach you?",
    "What's a movie or series you'd tell everyone to watch?",
    "What's your go-to comfort food?",
    "If you could have dinner with anyone, who and why?",
    "What's your most useless talent?",
    "What did you want to be when you were ten?",
    "What's a small thing that always makes you smile?",
    "What's the most interesting place you've lived or visited?"
  ], STR));
  add(D.tod.dares, mk([
    "Say your name and one fun fact about you in a movie-trailer voice.",
    "Teach everyone a word or phrase from your language or hometown.",
    "Do a 15-second impression of your favourite animal.",
    "Invent a handshake with the person on your left. Everyone copies it.",
    "Describe your day like a sports commentator.",
    "Give a 20-second sales pitch for the object nearest to you."
  ], STRCOL));

  add(D.tod.truths, mk([
    "What's the best part of your job that most people don't know about?",
    "What's the best piece of career advice you've received?",
    "What's a skill you've picked up at work that you're proud of?",
    "What's the funniest thing that's happened in a meeting?",
    "What's a tool or shortcut you can't live without?",
    "What would your dream workday look like?",
    "What job did you want as a kid?",
    "What's the best team you've worked in, and what made it good?",
    "What's one thing this team does really well?",
    "What's your go-to lunch order?",
    "What's something you've learned from someone on this team?",
    "If you could swap jobs with someone here for a day, who and why?"
  ], COL));
  add(D.tod.dares, mk([
    "Explain your job to a five-year-old in 20 seconds.",
    "Pitch a made-up product to the group in 20 seconds.",
    "Act out a meeting that could have been an email, in 15 seconds.",
    "Do your best impression of the office printer having a bad day."
  ], COL));

  add(D.tod.truths, mk([
    "What's your favourite food in the whole world?",
    "If you could have any superpower, what would it be?",
    "What's the funniest thing you've ever seen?",
    "What's your favourite cartoon and why?",
    "If you were an animal, which one and why?",
    "What would you do if you were invisible for a day?",
    "What's the best dream you remember?",
    "What do you want to be when you grow up?",
    "What's your favourite game to play with friends?",
    "Who is your hero, and why?",
    "What's the funniest excuse you've ever given a teacher for not doing your homework?",
    "If you could eat only one thing for a week, what would it be?"
  ], KID));
  add(D.tod.dares, mk([
    "Make your best animal sound and let everyone guess it.",
    "Walk like a robot to the door and back.",
    "Pretend to be a monkey for 10 seconds.",
    "Do 5 star jumps and shout your name each time.",
    "Sing Happy Birthday in a funny voice.",
    "Act out your favourite cartoon character. The group guesses.",
    "Hop on one foot for 10 seconds.",
    "Say a tongue twister three times fast.",
    "Draw a picture in the air with your nose. The group guesses it.",
    "Freeze like a statue until the next spin."
  ], KID));

  /* ---------- Never Have I Ever (grown-up, honest, mild) ---------- */
  add(D.never, deep([
    "pretended to be fine when I wasn't",
    "regretted a text the second I sent it",
    "stayed up all night overthinking one sentence",
    "said yes to something I wanted to say no to",
    "cried during a movie and denied it",
    "been jealous of a friend and never told them",
    "faked being busy to avoid someone",
    "wished I could redo a whole year",
    "felt like I didn't belong in this group",
    "been scared of what comes after college",
    "lied about where I was to avoid a plan",
    "forgotten a friend's birthday and covered it up",
    "stayed in touch with someone longer than I should have",
    "wanted to quit something and didn't",
    "had a friendship end badly",
    "kept a secret from this group for over a year",
    "talked to myself in the mirror before something big",
    "texted the wrong person something embarrassing",
    "ghosted someone",
    "stalked someone's profile for an hour",
    "borrowed money and been slow to return it",
    "regretted not speaking up when it mattered",
    "missed someone I thought I was over",
    "changed my plans because of what people might think"
  ], F, 1));
  add(D.never, mk([
    "travelled alone", "watched a whole series in one day", "learned a language and never used it", "been on a plane by myself",
    "eaten the same meal for a whole week", "got lost in a city I didn't know",
    "met someone famous", "sung in front of strangers", "been to a concert I didn't enjoy", "tried a food I couldn't pronounce",
    "stayed up to watch a sunrise", "missed my stop on public transport", "been told I look like someone famous"
  ], ['strangers', 'colleagues', 'family']));

  /* ---------- Would You Rather ---------- */
  add(D.wyr, [
    ["Have a job you love that pays less", "Have a job you dislike that pays very well", 0, F, 1],
    ["Move abroad alone for a dream job", "Stay near your family and friends forever", 0, F, 1],
    ["Know exactly what everyone thinks of you", "Never know", 0, F, 1],
    ["Have one very close friend for life", "Have ten good friends who change every few years", 0, F, 1],
    ["Be able to redo one decision", "Know the outcome of one decision in advance", 0, F, 1],
    ["Always say the honest thing, even if it hurts", "Always say the comforting thing, even if it's not true", 0, F, 1],
    ["Relive your best day once more", "See one day of your future", 0, F, 1],
    ["Be remembered for being kind", "Be remembered for being brilliant", 0, F, 1],
    ["Have more time", "Have more money", 0, F, 1],
    ["Tell your friends your biggest fear", "Tell them your biggest dream", 0, F, 1],
    ["Know all your friends' secrets", "Have a friend who knows all of yours", 0, F, 1],
    ["Go back to college knowing what you know now", "Skip ahead ten years to a stable life", 1, F, 1],
    ["Be the smartest person in the room", "Be the most liked person in the room", 0, F, 1],
    ["Spend a year doing exactly what you love with no income", "Spend a year securing your future in a job you dislike", 1, F, 1],
    ["Hear the honest truth from a friend", "Hear a kind lie from a friend", 0, F, 1],
    ["Have a loud, packed weekend every weekend", "Have a quiet, empty weekend every weekend", 0, STRCOL],
    ["Travel to a new country every year", "Live in your favourite city forever", 0, STRCOL],
    ["Learn any skill instantly", "Be able to talk to animals", 0, KID],
    ["Have a pet dragon", "Have a pet unicorn", 0, KID],
    ["Live in a treehouse", "Live in a castle", 0, KID],
    ["Be able to fly", "Be able to turn invisible", 0, KID],
    ["Eat ice cream for every meal", "Eat pizza for every meal", 0, KID],
    ["Have a robot friend", "Have a talking dog", 0, KID],
    ["Spend a day at a theme park", "Spend a day at the beach", 0, KID]
  ]);
})();
