/* Spicy mode: cheeky, flirty, never explicit. Only for close friends aged 18+, and only after the group confirms (see A.spicyOn in js/core.js).
   House rules for anything added here (node tests/check.js enforces the word list):
   - Cheeky means crushes, dating, flirting, embarrassing love-life stories and silly romantic dares.
   - Never explicit: nothing sexual, no body talk, no ranking of looks, no touching dares, no drinking, no private details others must reveal.
   - Everything can be skipped, and nothing targets one person for being single, taken or shy.
   Items are merged into the normal decks with s: 1 (so they stay hidden unless spicy is on). Each entry is [English, Hinglish];
   wyr entries are [optionA, optionB, HinglishA, HinglishB]. Hinglish stays gender-neutral where it can ("pachtana", not "pachtaya"). */
(function () {
  'use strict';
  var D = AATAA.data, H = D.hi = D.hi || {};

  var likely = [
    ["slide into someone's DMs at 2 AM", "raat ke 2 baje kisi ke DM mein ghus jaaye"],
    ["have a crush on a fictional character", "kisi fictional character pe crush rakhe"],
    ["get rejected and say “I was only joking”", "reject hone ke baad bole “main to bas mazak kar rahe the”"],
    ["be the first one here to get married", "yahan sabse pehle shaadi kare"],
    ["send a risky text to the wrong person", "galti se kisi ko risky message bhej de"],
    ["fall in love on a trip and forget about it by Monday", "trip pe pyaar kar le aur Monday tak bhool jaaye"],
    ["flirt with the waiter to get a discount", "discount ke liye waiter se flirt kare"],
    ["stalk a crush's profile for hours", "crush ki profile pe ghanton stalking kare"],
    ["have the most dramatic breakup story", "sabse dramatic breakup story rakhe"],
    ["keep their love life a total mystery", "apni love life ko poora raaz rakhe"],
    ["use the worst pickup line in history", "history ki sabse ghatiya pickup line maare"],
    ["say “nothing serious for me” and fall in love within a week", "bole “mujhe kuch serious nahi chahiye” aur hafte bhar mein pyaar kar baithe"],
    ["keep an old love letter hidden somewhere", "kahin ek purana love letter chhupa ke rakhe"],
    ["turn a friendly chat into a date", "dosti wali chat ko date bana de"],
    ["give relationship advice while being single", "khud single hote hue bhi relationship advice de"],
    ["reply “k” and ruin someone's whole day", "sirf “k” reply karke kisi ka poora din kharab kar de"],
    ["get butterflies from a stranger's smile", "kisi ajnabi ki muskaan se dil dhadka baithe"],
    ["cry during a romantic movie and deny it", "romantic movie mein roye aur mana kar de"],
    ["write a poem for a crush", "crush ke liye kavita likh de"],
    ["check their reflection in the middle of a conversation", "baat karte hue beech mein apna reflection check kare"],
    ["plan the most over-the-top proposal", "sabse over-the-top proposal plan kare"],
    ["take three hours to pick an outfit for a date", "date ke liye outfit chunne mein teen ghante laga de"],
    ["ghost someone and then wave at them in public", "kisi ko ghost karke public mein unhe hello bol de"],
    ["become a love guru on Instagram", "Instagram pe love guru ban jaaye"],
    ["act super cool while being nervous around a crush", "crush ke saamne ghabrate hue bhi cool banne ki acting kare"]
  ];

  var never = [
    ["sent a message and regretted it instantly", "message bhejke turant pachtana ho gaya"],
    ["had a crush on a teacher or a boss", "kisi teacher ya boss pe crush rakhna"],
    ["gone on a blind date", "blind date pe jaana"],
    ["flirted just to get a discount or a favour", "discount ya kaam nikalwane ke liye flirt karna"],
    ["checked a story's viewers hoping one person saw it", "story ke viewers check karna ki kisi khaas ne dekhi ya nahi"],
    ["practised a conversation with my crush in the mirror", "crush se baat karne ki mirror ke saamne practice karna"],
    ["been rejected and pretended I didn't care", "reject hone ke baad aise dikhana ki farak nahi padta"],
    ["fallen for a friend's friend", "dost ke kisi dost pe dil aa jaana"],
    ["sent a good-morning message just to start a chat", "baat shuru karne ke liye good morning message bhejna"],
    ["left someone on “seen” on purpose", "jaan-boojh kar kisi ko “seen” pe chhod dena"],
    ["been caught staring at someone", "kisi ko ghoorte hue pakde jaana"],
    ["written a message to a crush and deleted it", "crush ko message likhke delete kar dena"],
    ["made up an excuse to get out of a date", "date se bachne ke liye bahana banana"],
    ["liked an old photo by accident while stalking", "stalk karte hue galti se purani photo like kar dena"],
    ["said “I love you” first", "sabse pehle “I love you” bolna"],
    ["cried over a breakup song", "breakup song sunke rona"],
    ["fallen in love at first sight", "pehli nazar mein pyaar ho jaana"],
    ["changed my profile picture for one particular person", "kisi ek insaan ke liye profile picture badalna"],
    ["used a cheesy pickup line on someone", "kisi pe cheesy pickup line maarna"],
    ["dressed up just in case I ran into someone", "kisi se achanak mulaqat ho jaaye is soch se khaas taiyaar hokar jaana"],
    ["taken 20 selfies to post just one", "ek post ke liye 20 selfies lena"],
    ["had a long-distance crush", "door baithe kisi pe crush rakhna"],
    ["kept a gift from someone I liked", "pasandida insaan ka diya gift sambhal ke rakhna"],
    ["talked about one person for hours with my friends", "dosto ke saath kisi ek ke baare mein ghanton baat karna"],
    ["sent a risky text and then claimed my phone was hacked", "risky message bhejke bolna ki phone hack ho gaya tha"]
  ];

  var rank = [
    ["Who is the best flirt?", "Sabse acchha flirt kaun hai?"],
    ["Who would be the best wingman?", "Sabse acchha wingman kaun banega?"],
    ["Who has the best pickup lines?", "Kiske pickup lines sabse acche hain?"],
    ["Who would be the worst at hiding a crush?", "Crush chhupane mein sabse kharab kaun hoga?"],
    ["Who gives the best relationship advice?", "Relationship advice sabse acchi kaun deta hai?"],
    ["Who takes the longest to get ready for a date?", "Date ke liye taiyaar hone mein sabse zyada time kaun lega?"],
    ["Who would plan the most romantic date?", "Sabse romantic date kaun plan karega?"],
    ["Who is the most dramatic when they're in love?", "Pyaar mein sabse dramatic kaun hota hai?"],
    ["Who would text first after a fight?", "Ladai ke baad sabse pehle message kaun karega?"],
    ["Who is the hardest to impress?", "Kisko impress karna sabse mushkil hai?"],
    ["Who is the most romantic at heart?", "Dil se sabse romantic kaun hai?"],
    ["Who would be best at dating apps?", "Dating apps pe sabse zabardast kaun hoga?"],
    ["Who would write the most cringe love letter?", "Sabse cringe love letter kaun likhega?"],
    ["Who is best at charming their way out of trouble?", "Muskura ke mushkil se bachne mein sabse acchha kaun hai?"]
  ];

  var wyr = [
    ["Text your crush “hi” right now", "Never talk to your crush again", "Abhi apne crush ko “hi” bhejo", "Crush se kabhi baat mat karo"],
    ["Have a dramatic movie-style confession", "Confess quietly by text", "Movie jaisa dramatic confession karo", "Chupchaap message pe confess karo"],
    ["Go on a date with your celebrity crush and have it be awkward", "Never meet them but get a signed photo", "Celebrity crush ke saath date pe jao aur sab awkward ho", "Unse kabhi mat milo par signed photo pao"],
    ["Be a hopeless romantic", "Be a shameless flirt", "Hopeless romantic bano", "Besharam flirt bano"],
    ["Have your Spotify playlist played out loud for the room", "Have your gallery shown for 10 seconds", "Apni Spotify playlist sabke saamne bajao", "Apni gallery 10 second ke liye sabko dikhao"],
    ["Always know when someone likes you", "Always know when someone is lying to you", "Hamesha pata chale ki kaun tumhe pasand karta hai", "Hamesha pata chale ki kaun tumse jhooth bol raha hai"],
    ["Be stuck in a lift with your crush", "Be stuck in a lift with your boss", "Crush ke saath lift mein phans jao", "Boss ke saath lift mein phans jao"],
    ["Plan a surprise date", "Be surprised with a date", "Surprise date plan karo", "Tumhare liye surprise date plan ho"],
    ["A date who is funny but always late", "A date who is on time but boring", "Date jo funny hai par hamesha late", "Date jo time pe aata hai par boring hai"],
    ["Meet someone through a dating app", "Meet someone through friends", "Dating app se kisi se milo", "Dosto ke through kisi se milo"],
    ["Get a handwritten love letter", "Get a song dedicated to you on the radio", "Haath se likha love letter pao", "Radio pe tumhare liye dedicated gaana bajaye"],
    ["Never be able to flirt again", "Flirt with everyone uncontrollably for a day", "Kabhi flirt na kar pao", "Ek din sabse control ke bina flirt karo"],
    ["A romantic rooftop dinner", "A street food date in the rain", "Rooftop pe romantic dinner", "Baarish mein street food date"],
    ["Always say exactly what you feel", "Never say what you feel", "Hamesha jo feel karo wahi bol do", "Jo feel karo kabhi mat bolo"],
    ["A first date at a pani puri stall", "A first date at a fancy restaurant", "Pehli date pani puri ke thele pe", "Pehli date fancy restaurant mein"],
    ["Let your best friend plan your next date", "Let your family plan your next date", "Best friend tumhari agli date plan kare", "Ghar waale tumhari agli date plan karein"],
    ["Your crush finds your old embarrassing photos", "Your crush hears your angry voice note", "Crush ko tumhari purani sharmnaak photos mil jaaye", "Crush tumhara gusse wala voice note sun le"],
    ["Be the first one to move on after a breakup", "Never get dumped, but never fall deeply either", "Breakup ke baad sabse pehle aage badho", "Kabhi dumped na ho par gehra pyaar bhi na ho"],
    ["Have a long-distance love story", "Have a next-door-neighbour love story", "Long-distance wali love story", "Padosi wali love story"],
    ["Win a dinner date with any movie star", "Win a lifetime supply of your favourite food", "Kisi bhi movie star ke saath dinner date jeeto", "Apne favourite khane ki zindagi bhar ki supply jeeto"]
  ];

  var truths = [
    ["What's the cheesiest pickup line you've ever used or received?", "Ab tak ki sabse cheesy pickup line kaunsi use ki ya tumhe mili?"],
    ["What's your biggest turn-off on a date?", "Date mein tumhara sabse bada turn-off kya hai?"],
    ["Describe your ideal first date in 10 seconds.", "10 second mein apni perfect first date batao."],
    ["What's the most romantic thing someone has done for you?", "Kisi ne tumhare liye sabse romantic cheez kya ki hai?"],
    ["What's your most embarrassing dating story?", "Tumhari sabse sharmnaak dating story kya hai?"],
    ["What's the longest you've waited to reply to someone you liked, and why?", "Kisi pasandida insaan ko reply karne mein sabse zyada kitna time lagaya, aur kyun?"],
    ["What's your love language: words, gifts, quality time or helping out?", "Tumhari love language kya hai: baatein, gifts, saath ka time ya madad?"],
    ["What's one red flag you always ignore?", "Wo kaunsa red flag hai jise tum hamesha ignore kar dete ho?"],
    ["What's the first thing you notice about someone you like?", "Jo pasand aaye, uski sabse pehle kya cheez notice karte ho?"],
    ["Who here would you trust most with a secret crush? Why?", "Yahan kispe sabse zyada bharosa hai ki wo tumhara secret crush sambhal lega? Kyun?"],
    ["What's the nicest thing you've done to impress someone?", "Kisi ko impress karne ke liye tumne sabse acchi cheez kya ki?"],
    ["Which song makes you think of someone you liked?", "Kaunsa gaana tumhe kisi pasandida insaan ki yaad dilata hai?"],
    ["What would your dating profile bio honestly say?", "Tumhare dating profile ka bio sach mein kya kehta?"],
    ["What's the most you've ever spent to impress someone?", "Kisi ko impress karne ke liye tumne ek baar mein sabse zyada kitna kharcha kiya?"],
    ["Have you ever pretended to like something to impress someone? What was it?", "Kya tumne kabhi kisi ko impress karne ke liye kisi cheez ko pasand karne ka natak kiya? Kya thi wo?"],
    ["What's your biggest fear about falling in love?", "Pyaar mein padne ke baare mein tumhara sabse bada darr kya hai?"],
    ["What's the best compliment you've ever received?", "Tumhe ab tak ki sabse acchi taareef kaunsi mili hai?"],
    ["Who in this room would plan the best date, and why?", "Is room mein kaun sabse acchi date plan karega, aur kyun?"],
    ["What's the funniest thing that ever happened on a date?", "Kisi date pe ab tak ki sabse funny cheez kya hui?"],
    ["Which movie scene do you wish would happen to you in real life?", "Kaunsa movie scene tum chahte ho ki asli zindagi mein tumhare saath ho?"],
    ["Where did you last notice a stranger and think “wow”?", "Aakhri baar kahan kisi ajnabi ko dekhke tumne socha “wow”?"],
    ["Which Bollywood couple is your relationship goal?", "Kaunsa Bollywood couple tumhara relationship goal hai?"]
  ];

  var dares = [
    ["Recite a cheesy love poem to {p} in your most dramatic voice.", "{p} ko apni sabse dramatic awaaz mein ek cheesy love poem sunao."],
    ["Do your best Bollywood hero entry and say a filmy love dialogue.", "Bollywood hero jaisi entry maaro aur ek filmy pyaar wala dialogue bolo."],
    ["Give your best pickup line to the person on your right. They rate it out of 10.", "Apne right wale ko apni best pickup line do. Wo 10 mein se number denge."],
    ["Act out a romantic movie scene in 20 seconds. The group guesses the film.", "20 second mein koi romantic movie scene act karo. Baaki film guess karein."],
    ["Let the group write your dating profile bio. Read it out proudly.", "Group tumhara dating profile bio likhe. Use shaan se padho."],
    ["Wink at everyone in the room, one by one, without laughing.", "Kamre mein sabko ek ek karke aankh maaro, bina hase."],
    ["Describe your dream partner using only gestures. The group guesses.", "Apna dream partner sirf ishaaron se batao. Baaki guess karein."],
    ["Serenade the group with your favourite love song for 15 seconds.", "Apna favourite love song 15 second tak sabko gaake sunao."],
    ["Give {p} a dramatic compliment, as if you're in a movie.", "{p} ko movie jaisi dramatic taareef do."],
    ["Finish this sentence about {p}, in the nicest way: “I'm not saying I like you, but…”", "{p} ke baare mein ye sentence sabse pyaare tareeke se poora karo: “Aisa nahi hai ki tum mujhe pasand ho, par…”"],
    ["Read a grocery list in your best romantic radio host voice.", "Apne best romantic radio host ki awaaz mein ek grocery list padho."],
    ["Show the group your most-used emoji and explain why.", "Apna sabse zyada use hone wala emoji dikhao aur wajah batao."],
    ["Propose to a cushion with an over-the-top speech.", "Ek cushion ko over-the-top speech ke saath propose karo."],
    ["Tell the group about your funniest “almost date”, no names.", "Apni sabse funny “almost date” batao, bina naam liye."],
    ["Strike a romantic movie poster pose and hold it for 10 seconds.", "Romantic movie poster jaisa pose maaro aur 10 second tak pakdo."],
    ["Say a slow, dramatic “I will always remember this moment” to the nearest object.", "Paas ki kisi cheez ko dheere, dramatic andaaz mein bolo “Ye pal hamesha yaad rahega”."]
  ];

  var forfeits = [
    ["Say a pickup line out loud to the whole group.", "Poore group ke saamne ek pickup line bolo."],
    ["Describe your last crush in exactly three words (no names).", "Apne pichle crush ko bilkul teen shabdon mein batao (naam nahi)."],
    ["Do a slow-motion romantic walk across the room.", "Kamre mein slow motion mein romantic walk karo."],
    ["Read out the last emoji you used and tell the story behind it.", "Jo aakhri emoji use kiya wo bolo aur uske peeche ki kahani batao."],
    ["Give a dramatic “Rose Day” speech to the person on your left.", "Apne left wale ko dramatic “Rose Day” speech do."],
    ["Make up a love song about the bomb and sing the chorus.", "Bomb ke upar ek love song banao aur uska chorus gaao."],
    ["Write a two-line love poem about the person who passed you the bomb.", "Jisne bomb tumhe pass kiya, uske liye do line ki love poem likho."],
    ["Wink at the next person who speaks, without laughing.", "Jo agla bole, use bina hase aankh maaro."]
  ];

  function mk(t) { return { t: t, m: 1, a: ['friends'], s: 1 }; }
  function add(list, target, wrap) {
    list.forEach(function (p) { target.push(wrap ? wrap(p[0]) : mk(p[0])); H[p[0]] = p[1]; });
  }
  add(likely, D.likely);
  add(never, D.never);
  add(rank, D.rank);
  add(truths, D.tod.truths);
  add(dares, D.tod.dares);
  add(forfeits, D.bomb.forfeits);
  wyr.forEach(function (p) {
    D.wyr.push([p[0], p[1], 1, ['friends'], 0, undefined, 1]);           // [a, b, minAge, audiences, deep, occasions, spicy]
    H[p[0]] = p[2]; H[p[1]] = p[3];
  });

  D.spicy = { likely: likely, never: never, rank: rank, wyr: wyr, truths: truths, dares: dares, forfeits: forfeits };
})();
