/* Surprises. Mild and silly on purpose: nothing here needs anyone to share anything private.
   breaks: quick group challenges that can pop up between rounds. Each is [English, Hinglish].
     {p} and {q} become two different players from tonight's crew, {L} becomes a random letter.
   night: twists for Game Night (their rules live in js/surprise.js, the words live here).
     lv is the crew level that unlocks the twist. */
AATAA.data.twists = {
  breaks: [
    ['🎤', 'Give a 10-second acceptance speech, {p}, as if you just won an Oscar. Everyone else: applaud like crazy.', '{p}, 10 second ka acceptance speech do, jaise Oscar jeet gaye ho. Baaki sab: zor se taali bajao.'],
    ['🕺', 'Everybody stand up and copy {p}’s dance move. {p}, you decide the move.', 'Sab khade ho jao aur {p} ka dance step copy karo. Step {p} decide karega.'],
    ['🐔', '{p} has to make the group laugh using only animal sounds. 15 seconds, go!', '{p} ko sirf janwaron ki awaaz se sabko hasana hai. 15 second, chalo!'],
    ['🤐', 'Freeze! Nobody speaks or moves for 15 seconds. The first one to crack up is the Giggle Champion.', 'Freeze! 15 second tak koi na bole na hile. Jo pehle hasa, wo Giggle Champion.'],
    ['📸', 'Everyone strike your best pose on 3. {p}, count down 3, 2, 1!', 'Sab 3 pe apna best pose maaro. {p}, 3, 2, 1 gino!'],
    ['🗣️', '{p}, say the alphabet backwards from Z for 10 seconds. The rest of you count the mistakes.', '{p}, 10 second mein Z se alphabet ulta bolo. Baaki galtiyan gino.'],
    ['🎬', '{p} acts out the last movie they watched, no words. The group guesses.', '{p} apni dekhi hui aakhri film bina bole act kare. Baaki guess karo.'],
    ['👑', 'Hot seat! Everyone says one nice thing about {p}, going around the circle.', 'Hot seat! Sab {p} ke baare mein ek achhi baat bolo, ek ke baad ek.'],
    ['🔤', 'Rapid fire: take turns naming foods that start with {L}. Whoever freezes or repeats is out.', 'Rapid fire: baari-baari {L} se shuru hone wale khane ke naam bolo. Jo ruka ya repeat kiya, wo out.'],
    ['🥁', 'Everyone drums a beat on the nearest surface, {p} leads. Keep it going for 10 seconds.', 'Sab paas ki cheez pe beat bajao, {p} lead karega. 10 second tak chalao.'],
    ['👆', 'On 3, everyone points at who is most likely to be late to their own wedding. 1, 2, 3!', '3 pe sab us bande ki taraf ungli karo jo apni hi shaadi mein late hoga. 1, 2, 3!'],
    ['🧘', 'Group stretch! Everyone stands up and shakes it out for 10 seconds. You earned it.', 'Group stretch! Sab khade ho kar 10 second khud ko hilao. Tumne kamaya hai.'],
    ['🎵', '{p} hums a song. First person to name it wins bragging rights.', '{p} ek gaana hum kare. Jo pehle naam bataye, uski jai jai.'],
    ['💡', 'Fun fact time: {p} shares something about themselves that nobody here knows (keep it fun!).', 'Fun fact time: {p} apne baare mein kuch aisa bataye jo yahan kisi ko nahi pata (mazedaar hi rakhna!).'],
    ['🍿', 'Snack vote: on 3, everyone shouts their favourite snack at once. Did anyone match?', 'Snack vote: 3 pe sab ek saath apna favourite snack chillao. Kisi ka match hua?'],
    ['🔄', 'Everyone swap seats with someone, fast! The last one sitting down gets cheered at.', 'Sab kisi se apni seat badlo, jaldi! Jo sabse last baithe, uske liye cheer karo.'],
    ['🎭', '{p} is the TV host for 30 seconds: announce the next game like it’s the Grand Finale.', '{p} 30 second ke liye TV host: agle game ka announcement aise karo jaise Grand Finale ho.'],
    ['🐢', 'Slow-motion round! Everybody talks in slow motion for 30 seconds. Nobody breaks!', 'Slow-motion round! 30 second tak sab slow motion mein bolo. Koi hasna nahi!'],
    ['💬', 'Compliment chain: everyone compliments the person on their left. Start with {p}.', 'Compliment chain: sab apne left wale ki taareef karo. {p} se shuru karo.'],
    ['📣', '{p}, announce a made-up news headline about this group. The sillier the better.', '{p}, is group ke baare mein ek banai hui news headline sunao. Jitni funny, utni achhi.'],
    ['✊', 'Rock-paper-scissors showdown: {p} vs {q}! Winner gets bragging rights tonight.', 'Rock-paper-scissors ka muqabla: {p} vs {q}! Jo jeete, aaj raat uski shaan.'],
    ['👀', '{p} and {q}: staring contest! First to blink or smile loses.', '{p} aur {q}: staring contest! Jo pehle palak jhapke ya hase, wo haara.'],
    ['🎒', 'Show and tell: everyone grabs one thing from their pocket or bag. {p} crowns the most interesting one.', 'Show and tell: sab apni pocket ya bag se ek cheez nikalo. {p} sabse interesting wali ko winner banaye.'],
    ['🕵️', '{p} describes someone in the room in exactly three words. The group guesses who.', '{p} kamre ke kisi ek bande ko sirf teen shabdon mein describe kare. Baaki guess karo kaun.'],
    ['🥳', 'Invent a team name together and chant it three times. Loudest chant wins.', 'Milkar ek team name socho aur teen baar chillao. Jiski awaaz sabse zor ki, wo jeeta.'],
    ['🤸', '{p} has to stand on one leg for 15 seconds. Everyone else tries to make them laugh (no touching!).', '{p} ko 15 second ek pair pe khade rehna hai. Baaki hasane ki koshish karo (chhoona nahi!).'],
    ['🎙️', '{p}, do your best news-reader voice and read out the next 10 seconds of what everyone is doing.', '{p}, news-reader wali awaaz mein agle 10 second ki sabki harkatein commentary karke sunao.'],
    ['🤫', 'Whisper round: for the next 20 seconds everyone can only whisper. Louder than a whisper = a funny face.', 'Whisper round: agle 20 second sab sirf dheere bolo. Zor se bola to funny face banana padega.'],
    ['🦸', 'Everyone picks a superhero name for the person on their right. Say them all at the same time on 3!', 'Sab apne right wale ke liye ek superhero naam socho. 3 pe sab ek saath bolo!']
  ],

  night: {
    double:  { id: 'double',  lv: 1, e: '⚡', t: ['Double Points!', 'Double Points!'], d: ['Whatever the next game awards counts twice. Play like you mean it.', 'Agla game jo points dega, wo double ginenge. Dum lagake khelo.'] },
    underdog:{ id: 'underdog',lv: 1, e: '🐶', t: ['Underdog Boost', 'Underdog Boost'], d: ['{n} is at the bottom of the night board, so they get +3 right now. Comeback season!', '{n} night board mein sabse neeche hain, isliye abhi +3 mil rahe hain. Comeback season!'] },
    steal:   { id: 'steal',   lv: 3, e: '🦹', t: ['The Heist', 'The Heist'], d: ['{n} sneaks over and steals 2 points from {m}. Rude. Brilliant.', '{n} chupke se {m} ke 2 points chura lete hain. Badtameez. Zabardast.'] },
    crowd:   { id: 'crowd',   lv: 3, e: '🗳️', t: ['Crowd’s Choice', 'Crowd’s Choice'], d: ['Everyone point at whoever has been the most fun tonight. Pick them below: +2 points.', 'Sab us bande ki taraf ungli karo jo aaj raat sabse mazedaar raha. Neeche chuno: +2 points.'] },
    jackpot: { id: 'jackpot', lv: 5, e: '🎰', t: ['Jackpot!', 'Jackpot!'], d: ['One lucky player wins +4 points. Tap to spin and see who!', 'Ek lucky player ko +4 points milenge. Spin dabao aur dekho kaun!'] }
  }
};
