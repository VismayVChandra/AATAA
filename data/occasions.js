/* Occasion packs: prompts written for a specific kind of night. Each item carries o: [occasion] so it only shows when that occasion is picked
   (see A.occOK in js/core.js). English and Hinglish live side by side here; the Hinglish is registered into AATAA.data.hi.
   Occasions: hostel, roadtrip, team, wedding, festival, party. Mild only. */
(function () {
  var D = AATAA.data; D.hi = D.hi || {};

  AATAA.occasions = [
    { id: 'any', emoji: '✨', label: 'Just hanging out', sub: 'No theme. A bit of everything', who: ['friends', 'family', 'strangers', 'colleagues', 'kids'] },
    { id: 'hostel', emoji: '🌙', label: 'Hostel / late night', sub: 'Roommates, chai and no sleep', who: ['friends', 'strangers'] },
    { id: 'roadtrip', emoji: '🚗', label: 'Road trip', sub: 'Long drive, one phone, patchy signal', who: ['friends', 'family', 'strangers', 'colleagues', 'kids'] },
    { id: 'team', emoji: '💼', label: 'Team outing', sub: 'Office offsite. Fun and work-safe', who: ['colleagues', 'strangers', 'friends'] },
    { id: 'wedding', emoji: '🎊', label: 'Wedding & functions', sub: 'Cousins, relatives and waiting for the food', who: ['friends', 'family', 'strangers', 'colleagues', 'kids'] },
    { id: 'festival', emoji: '🪔', label: 'Festival night', sub: 'Diwali, Eid, Christmas, Holi', who: ['friends', 'family', 'strangers', 'colleagues', 'kids'] },
    { id: 'party', emoji: '🎉', label: 'House party', sub: 'Loud, social and snacks everywhere', who: ['friends', 'strangers', 'family', 'kids'] }
  ];

  /* pairs: [english, hinglish] */
  function add(deck, o, a, pairs) {
    pairs.forEach(function (p) {
      var it = { t: p[0], o: [o] }; if (a) it.a = a;
      deck.push(it); D.hi[p[0]] = p[1];
    });
  }
  /* would-you-rather: [optionA, optionB, hinglishA, hinglishB] */
  function wyr(o, a, rows) {
    rows.forEach(function (r) { D.wyr.push([r[0], r[1], 0, a || null, 0, [o]]); D.hi[r[0]] = r[2]; D.hi[r[1]] = r[3]; });
  }
  var BOTH = ['friends', 'strangers'];

  /* ======================= HOSTEL / LATE NIGHT ======================= */
  add(D.tod.truths, 'hostel', BOTH, [
    ["What's the funniest roommate habit you've had to get used to?", "Roommate ki sabse funny aadat kaunsi hai jise tumhe jhelna pada?"],
    ["What's the latest you've ever stayed up in the hostel, and why?", "Hostel mein tum sabse der raat tak kab jaage ho, aur kyun?"],
    ["What's the weirdest thing you've ever cooked on a kettle or heater?", "Kettle ya heater pe tumne sabse ajeeb cheez kya pakayi hai?"],
    ["Which hostel rule have you broken the most?", "Hostel ka kaunsa rule tumne sabse zyada toda hai?"],
    ["What do you miss most about home when you're in the hostel?", "Hostel mein rehte hue ghar ki sabse zyada kya yaad aati hai?"]
  ]);
  add(D.tod.dares, 'hostel', BOTH, [
    ["Act out a hostel morning bathroom rush in 15 seconds.", "15 second mein hostel ki subah wali bathroom ki bhaag-daud act karke dikhao."],
    ["Do your best impression of the hostel warden.", "Hostel warden ki best nakal utaaro."],
    ["Cook an imaginary two-minute meal on a kettle and present it like a chef.", "Kettle pe ek imaginary do minute wala khana banao aur chef ki tarah pesh karo."]
  ]);
  add(D.never, 'hostel', BOTH, [
    ["lived on Maggi for a whole week", "poora hafta sirf Maggi pe guzara karna"],
    ["snuck food into the hostel after curfew", "curfew ke baad chupke se hostel mein khana laana"],
    ["borrowed a roommate's things without asking", "roommate ki cheezein bina pooche le lena"],
    ["stayed up all night before an exam and still not studied", "exam se pehle poori raat jaagna aur phir bhi padhai na karna"],
    ["worn someone else's clothes by mistake", "galti se kisi aur ke kapde pehen lena"],
    ["marked proxy attendance for a friend", "kisi dost ki proxy attendance lagana"]
  ]);
  wyr('hostel', BOTH, [
    ["Get biryani in the mess every day", "Get a private room with no Wi-Fi", "Mess mein roz biryani milna", "Private room milna par Wi-Fi bilkul nahi"],
    ["Share a room with your best friend forever", "Have a private room but live alone", "Hamesha apne best friend ke saath room share karna", "Private room hona par akele rehna"],
    ["Wake up for an 8 AM class every day", "Stay up till 4 AM every night", "Roz 8 baje ki class ke liye uthna", "Roz raat 4 baje tak jaagna"],
    ["Always have a full mess plate", "Always have a full phone recharge", "Hamesha mess ki plate bhari milna", "Hamesha phone ka recharge bhara hona"]
  ]);
  add(D.likely, 'hostel', BOTH, [
    ["survive on Maggi for a whole semester", "poora semester sirf Maggi pe nikaal de"],
    ["sleep through the morning bell and wake up in the evening", "subah ki ghanti mein so jaaye aur shaam ko uthe"],
    ["borrow your charger and never return it", "tumhara charger le aur kabhi wapas na kare"],
    ["call home for money on the fifteenth of the month", "mahine ki pandrah tareekh ko ghar se paise maange"]
  ]);

  /* ============================ ROAD TRIP ============================ */
  add(D.tod.truths, 'roadtrip', null, [
    ["What's the best road trip snack, and which one doesn't count?", "Road trip ka sabse acchha snack kaunsa hai, aur kaunsa gina hi nahi jaata?"],
    ["What's the longest you've gone without a bathroom break on a trip?", "Trip pe tum bina bathroom break ke sabse der tak kab reh paye ho?"],
    ["What's the guilty-pleasure song on your road trip playlist?", "Tumhari road trip playlist ka guilty-pleasure gaana kaunsa hai?"],
    ["What's the strangest place you've ever fallen asleep on a journey?", "Safar mein tum sabse ajeeb jagah pe kahan so gaye ho?"],
    ["If you had a no-limits road trip, where would you go and who would you take?", "Agar bina kisi limit ke road trip pe jaate, toh kahan jaate aur kisko le jaate?"]
  ]);
  add(D.tod.dares, 'roadtrip', null, [
    ["Start singing a song. Everyone joins in on the next line.", "Koi gaana shuru karo. Agli line sab milke gaayenge."],
    ["Narrate the view outside like a nature documentary for 30 seconds.", "Bahar ke nazare ki 30 second tak nature documentary ki tarah commentary karo."],
    ["Do a 20-second \"are we there yet?\" performance as a bored five-year-old.", "Ek bore hue paanch saal ke bachche ki tarah 20 second \"hum pahunche kya?\" wali acting karo."]
  ]);
  add(D.never, 'roadtrip', null, [
    ["asked \"are we there yet?\" as an adult", "bade hokar bhi \"hum pahunche kya?\" poochna"],
    ["fallen asleep in a car with my mouth open", "car mein munh khol ke so jana"],
    ["got lost because I trusted the GPS too much", "GPS pe zyada bharosa karke kho jana"],
    ["finished a whole packet of chips before the first toll", "pehle toll se pehle hi chips ka poora packet khatam kar dena"],
    ["sung at the top of my voice in a car and got caught", "car mein zor se gaana gaya aur pakde gaye"],
    ["needed a bathroom stop five minutes after leaving one", "bathroom se nikalne ke paanch minute baad hi dobara rukna pada"]
  ]);
  wyr('roadtrip', null, [
    ["Have a car with no AC", "Have a car with no music", "Aisi car jisme AC na ho", "Aisi car jisme music na ho"],
    ["Take the scenic route and arrive late", "Take the highway and arrive early", "Khoobsurat raaste se jao aur der se pahuncho", "Highway se jao aur jaldi pahuncho"],
    ["Drive for ten hours with great company", "Fly for two hours alone", "Acchhe saathiyon ke saath das ghante drive karna", "Akele do ghante ki flight lena"],
    ["Always be the one driving", "Always be the one choosing the music", "Hamesha gaadi chalane wala hona", "Hamesha music chunne wala hona"]
  ]);
  add(D.likely, 'roadtrip', null, [
    ["fall asleep within ten minutes of the car starting", "car chalne ke das minute mein so jaaye"],
    ["ask for a snack stop every hour", "har ghante snack ke liye rukne ko kahe"],
    ["forget the one thing they needed to pack", "wahi ek cheez bhool jaaye jo pack karni thi"],
    ["take over the playlist and never give it back", "playlist apne haath mein le le aur wapas na de"],
    ["ask \"how much longer?\" every fifteen minutes", "har pandrah minute mein poochhe \"aur kitna door hai?\""]
  ]);

  /* =========================== TEAM OUTING =========================== */
  var WORK = ['colleagues', 'strangers', 'friends'];
  add(D.tod.truths, 'team', WORK, [
    ["What's your favourite part of a team outing besides the food?", "Khane ke alawa team outing ka tumhara favourite hissa kya hai?"],
    ["What made the best team you've worked in so good?", "Tumhari ab tak ki sabse acchi team ko kis cheez ne acchha banaya?"],
    ["What's a small thing a teammate did that you really appreciated?", "Kisi teammate ne aisi kaunsi chhoti baat ki jo tumhe bahut acchi lagi?"],
    ["What's something you learned from this team that you didn't expect?", "Is team se tumne aisa kya seekha jiski tumhe umeed nahi thi?"],
    ["If you could change one thing about how meetings run, what would it be?", "Agar meetings ke chalne ka ek tareeka badal sakte, toh kya badalte?"]
  ]);
  add(D.tod.dares, 'team', WORK, [
    ["Give a 20-second \"employee of the month\" speech about the person on your right.", "Apne right wale ke liye 20 second ka \"employee of the month\" speech do."],
    ["Pitch a team name and slogan for this group in 20 seconds.", "Is group ke liye 20 second mein team ka naam aur slogan pitch karo."],
    ["Do your best impression of someone saying \"let's circle back on that\".", "Koi \"let's circle back on that\" bol raha ho, uski best nakal utaaro."]
  ]);
  add(D.never, 'team', WORK, [
    ["joined a meeting and forgotten to unmute", "meeting join karke unmute karna bhool jana"],
    ["told someone \"you're on mute\" when they weren't", "kisi ko \"tum mute pe ho\" bolna jabki wo mute nahi tha"],
    ["sent a message to the wrong group", "galat group mein message bhej dena"],
    ["replied \"noted\" without reading the message", "message padhe bina \"noted\" reply kar dena"],
    ["stayed late just for the free snacks", "sirf free snacks ke liye der tak ruk jana"],
    ["pretended my camera was broken", "camera kharab hone ka naatak karna"]
  ]);
  wyr('team', WORK, [
    ["Work from home forever", "Work from an office on a beach", "Hamesha ghar se kaam karna", "Samundar kinare ke office se kaam karna"],
    ["Have unlimited free coffee at work", "Have unlimited long lunch breaks", "Office mein unlimited free coffee", "Unlimited lambe lunch break"],
    ["Have no meetings on Fridays", "Have a four-day work week", "Shukrawar ko koi meeting nahi", "Hafte mein chaar din ka kaam"],
    ["Always be early to meetings", "Always have the best snacks at your desk", "Hamesha meeting mein time se pehle pahunchna", "Apni desk pe hamesha sabse acchhe snacks rakhna"]
  ]);
  add(D.likely, 'team', WORK, [
    ["say \"will check\" and never check", "\"dekhte hain\" bole aur kabhi na dekhe"],
    ["bring the best snacks to the office", "office mein sabse acchhe snacks lekar aaye"],
    ["crack a joke in the middle of a serious meeting", "serious meeting ke beech mein joke maar de"],
    ["organise the team outing every single time", "har baar team outing wo hi organise kare"],
    ["know every shortcut in a spreadsheet", "spreadsheet ka har shortcut jaanta ho"]
  ]);

  /* ======================= WEDDING & FUNCTIONS ======================= */
  add(D.tod.truths, 'wedding', null, [
    ["What's the funniest thing you've seen at a wedding?", "Shaadi mein tumne sabse funny cheez kya dekhi hai?"],
    ["What's your favourite wedding dish, the one you always go back for?", "Shaadi ka tumhara favourite khana kaunsa hai, jiske liye baar baar jaate ho?"],
    ["Which song makes you dance at any wedding, no matter what?", "Kaunsa gaana tumhe kisi bhi shaadi mein nachne pe majboor kar deta hai?"],
    ["What's your most awkward moment at a family function?", "Family function mein tumhara sabse awkward moment kaunsa raha hai?"],
    ["What's the best piece of wedding or marriage advice you've heard?", "Shaadi ya vivaah ke baare mein tumne sabse acchhi salah kaunsi suni hai?"]
  ]);
  add(D.tod.dares, 'wedding', null, [
    ["Do your best baraat dance for 15 seconds.", "15 second tak apna best baraat dance karo."],
    ["Give a 20-second wedding toast to the person on your left.", "Apne left wale ke liye 20 second ka wedding toast do."],
    ["Make a dramatic entry as the bride or groom.", "Dulhan ya dulhe ki tarah dramatic entry maaro."]
  ]);
  add(D.never, 'wedding', null, [
    ["danced at a wedding without knowing the steps", "shaadi mein bina steps jaane nachna"],
    ["eaten at a buffet like it was my last meal", "buffet mein aise khana jaise ye aakhri khana ho"],
    ["blocked the best photo spot and held up the line", "sabse acchhe photo spot pe khade hokar line rok dena"],
    ["cried at a wedding, happy or sad", "shaadi mein rona, khushi se ya dukh se"],
    ["gone to a wedding mainly for the food", "shaadi mein zyadatar khane ke liye jana"],
    ["hidden from a relative who wanted to ask personal questions", "kisi rishtedaar se chhup jana jo personal sawaal puchna chahte the"]
  ]);
  wyr('wedding', null, [
    ["Attend a grand wedding with no food", "Attend a small wedding with amazing food", "Shaandar shaadi jisme khana na ho", "Chhoti shaadi jisme khana kamaal ho"],
    ["Be the dancer at every wedding", "Be the photographer at every wedding", "Har shaadi mein dancer hona", "Har shaadi mein photographer hona"],
    ["Give the wedding speech", "Do the wedding dance", "Shaadi ka speech dena", "Shaadi mein dance karna"],
    ["Plan your wedding in one week", "Plan your wedding for two years", "Apni shaadi ek hafte mein plan karna", "Apni shaadi do saal tak plan karna"]
  ]);
  add(D.likely, 'wedding', null, [
    ["be the first one at the buffet", "buffet pe sabse pehle pahunche"],
    ["cry during the vidaai", "vidaai ke time ro de"],
    ["jump onto the stage and dance uninvited", "bina bulaye stage pe chadh ke nach de"],
    ["go back for a third helping of dessert", "meetha teesri baar lene chala jaaye"],
    ["disappear with the photographer for an hour", "ek ghante ke liye photographer ke saath gayab ho jaaye"]
  ]);

  /* ========================== FESTIVAL NIGHT ========================== */
  add(D.tod.truths, 'festival', null, [
    ["What's your favourite festival memory from childhood?", "Bachpan ki tumhari sabse pyaari festival wali yaad kaunsi hai?"],
    ["What's your favourite festival food, and who makes it best?", "Festival ka tumhara favourite khana kaunsa hai, aur use sabse acchha kaun banata hai?"],
    ["What's a festival tradition in your family that outsiders find funny?", "Tumhari family ki aisi kaunsi festival parampara hai jo bahar walon ko funny lagti hai?"],
    ["What's the best gift you've ever got at a festival?", "Kisi festival pe tumhe mila sabse acchha gift kaunsa tha?"],
    ["Which festival would you love to experience that you haven't yet?", "Kaunsa festival tum dekhna chahoge jo abhi tak nahi dekha?"]
  ]);
  add(D.tod.dares, 'festival', null, [
    ["Wish everyone a happy festival in the most dramatic way you can.", "Sabko festival ki shubhkamnayein sabse dramatic tareeke se do."],
    ["Dance to a festival song for 15 seconds.", "Kisi festival wale gaane pe 15 second tak nacho."],
    ["Describe your festival outfit like a fashion show host.", "Apne festival ke kapde fashion show host ki tarah describe karo."]
  ]);
  add(D.never, 'festival', null, [
    ["burned my fingers lighting a sparkler", "phuljhadi jalate hue ungli jala lena"],
    ["eaten so many sweets I felt sick", "itni mithai khana ki tabiyat kharab ho jaye"],
    ["remembered the gifts only on the last day", "gifts ke baare mein aakhri din yaad aana"],
    ["worn new clothes just for the festival photos", "sirf festival ki photos ke liye naye kapde pehenna"],
    ["slept through the whole festival afternoon", "festival ki poori dopahar so ke nikal dena"],
    ["got blamed for the crooked decorations", "tedhi sajawat ka ilzaam apne upar lena"]
  ]);
  wyr('festival', null, [
    ["Have sweets for every meal during the festival", "Have snacks for every meal during the festival", "Festival mein har meal mein mithai", "Festival mein har meal mein namkeen"],
    ["Visit all your relatives in one day", "Host all your relatives at home in one day", "Ek hi din mein saare rishtedaaron se milne jaana", "Ek hi din mein saare rishtedaaron ko ghar bulana"],
    ["Get new clothes every festival", "Get gift cards every festival", "Har festival pe naye kapde milna", "Har festival pe gift card milna"],
    ["Celebrate the festival with friends", "Celebrate the festival with family", "Festival dosto ke saath manana", "Festival family ke saath manana"]
  ]);
  add(D.likely, 'festival', null, [
    ["eat the last piece of mithai", "mithai ka aakhri piece kha jaaye"],
    ["light every lamp on the street", "poori gali ke saare diye jala de"],
    ["forget the gift for the host", "host ke liye gift laana bhool jaaye"],
    ["take a hundred festival selfies", "festival ki sau selfies le le"],
    ["sleep through the main event", "main event ke time so jaaye"]
  ]);

  /* ============================ HOUSE PARTY ============================ */
  var PARTY = null;                                  // parties happen with family and kids too, and these prompts are mild enough for everyone
  add(D.tod.truths, 'party', PARTY, [
    ["What's your party trick?", "Tumhara party trick kya hai?"],
    ["What's the best party you've ever been to, and what made it great?", "Tum jis sabse acchhi party mein gaye ho wo kaunsi thi, aur usme kya khaas tha?"],
    ["Which song makes you drop everything and dance?", "Kaunsa gaana sunte hi tum sab chhod ke nachne lagte ho?"],
    ["What's the most embarrassing thing you've done at a party?", "Party mein tumne sabse sharmnaak cheez kya ki hai?"],
    ["What snack disappears first at every party?", "Har party mein sabse pehle kaunsa snack khatam hota hai?"]
  ]);
  add(D.tod.dares, 'party', PARTY, [
    ["Start a dance move that everyone has to copy.", "Ek aisa dance move shuru karo jise sab copy karein."],
    ["Introduce yourself like a game-show host.", "Game-show host ki tarah apna introduction do."],
    ["Be the DJ: hum a song and the group guesses it in 15 seconds.", "DJ ban jao: ek gaana hum karo aur group 15 second mein guess kare."]
  ]);
  add(D.never, 'party', PARTY, [
    ["left a party without saying goodbye", "bina alvida kahe party se nikal jana"],
    ["been the last person to leave a party", "party se sabse aakhir mein nikalne wala insaan hona"],
    ["arrived at a party way too early", "party mein zaroorat se bahut jaldi pahunch jana"],
    ["pretended to know everyone at a party", "party mein sabko jaanne ka naatak karna"],
    ["danced like nobody's watching and found out they were", "aise nachna jaise koi dekh nahi raha aur pata chalna ki sab dekh rahe the"]
  ]);
  wyr('party', PARTY, [
    ["Be the DJ all night", "Be the host all night", "Poori raat DJ banna", "Poori raat host banna"],
    ["Go to a loud party", "Go to a quiet dinner", "Shor wali party mein jaana", "Shaant dinner mein jaana"],
    ["Always arrive first at a party", "Always leave last from a party", "Party mein hamesha sabse pehle pahunchna", "Party se hamesha sabse aakhir mein nikalna"],
    ["Have the best playlist", "Have the best snacks", "Sabse acchhi playlist hona", "Sabse acchhe snacks hona"]
  ]);
  add(D.likely, 'party', PARTY, [
    ["take over the aux cord", "aux cord apne haath mein le le"],
    ["be the last one to leave", "sabse aakhir mein nikle"],
    ["know everyone in the room within two minutes", "do minute mein room ke sabko jaan le"],
    ["hide in the kitchen the whole party", "poori party kitchen mein chhupa rahe"],
    ["start the dance floor", "dance floor shuru kare"]
  ]);

  /* ===== themed cards for Don't Say It and words for Draw & Pass (English only for now) ===== */
  D.forbiddenOcc = {
    hostel: [
      { t: "Warden", x: ["Hostel", "Rules", "Strict", "Gate"] }, { t: "Mess", x: ["Food", "Hostel", "Canteen", "Plate"] },
      { t: "Roommate", x: ["Share", "Bunk", "Friend", "Hostel"] }, { t: "Electric Kettle", x: ["Boil", "Water", "Tea", "Heat"] }
    ],
    roadtrip: [
      { t: "Highway", x: ["Road", "Cars", "Fast", "Toll"] }, { t: "Toll Booth", x: ["Highway", "Pay", "Money", "Gate"] },
      { t: "GPS", x: ["Maps", "Navigation", "Location", "Directions"] }, { t: "Petrol Pump", x: ["Fuel", "Car", "Tank", "Station"] }
    ],
    team: [
      { t: "Meeting", x: ["Office", "Agenda", "Boss", "Calendar"] }, { t: "Deadline", x: ["Date", "Late", "Work", "Project"] },
      { t: "Coffee Break", x: ["Tea", "Office", "Rest", "Cup"] }, { t: "Presentation", x: ["Slides", "PowerPoint", "Speak", "Audience"] }
    ],
    wedding: [
      { t: "Baraat", x: ["Procession", "Horse", "Groom", "Dance"] }, { t: "Mehendi", x: ["Henna", "Hands", "Design", "Bride"] },
      { t: "Buffet", x: ["Food", "Plates", "Queue", "Counter"] }, { t: "Varmala", x: ["Garland", "Flowers", "Exchange", "Stage"] }
    ],
    festival: [
      { t: "Sparkler", x: ["Fireworks", "Light", "Sparks", "Diwali"] }, { t: "Rangoli", x: ["Colours", "Floor", "Pattern", "Design"] },
      { t: "Mithai", x: ["Sweets", "Box", "Gift", "Festival"] }, { t: "Diya", x: ["Lamp", "Oil", "Light", "Flame"] }
    ],
    party: [
      { t: "DJ", x: ["Music", "Songs", "Party", "Speakers"] }, { t: "Dance Floor", x: ["Groove", "Party", "Moves", "Music"] },
      { t: "Snacks", x: ["Chips", "Food", "Eat", "Bowl"] }, { t: "Playlist", x: ["Songs", "Music", "Spotify", "Shuffle"] }
    ]
  };
  D.drawOcc = {
    hostel: ["Bunk bed", "Electric kettle", "Hostel gate", "Warden with a whistle", "Maggi on a heater"],
    roadtrip: ["Highway toll booth", "Car with luggage on top", "Petrol pump", "Sleeping passenger", "Dhaba by the road"],
    team: ["Meeting room", "Office chair race", "Coffee machine", "Team high-five", "Presentation screen"],
    wedding: ["Baraat horse", "Wedding mandap", "Buffet counter", "Wedding cake", "Decorated stage"],
    festival: ["Rangoli", "Diwali diya", "Sparkler", "Sweet box", "Decorated door"],
    party: ["DJ with speakers", "Dance floor", "Pizza boxes", "Balloons and streamers", "Disco ball"]
  };
})();
