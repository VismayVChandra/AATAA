/* More Imposter word categories. Same rule as data/words.js: each pair is two look-alike words, mild and India-flavoured. */
(function () {
  var W = AATAA.data.words;

  W.travel = { label: 'Travel', emoji: '🧳', pairs: [
    ['Goa','Pondicherry'],['Manali','Shimla'],['Train','Bus'],['Flight','Helicopter'],['Passport','Visa'],
    ['Tent','Hotel'],['Sleeper class','AC coach'],['Backpack','Suitcase'],['Beach','Waterfall'],['Road trip','Trek'],
    ['Maps','Compass'],['Toll gate','Check post'],['Homestay','Resort'],['Boarding pass','Ticket'],['Sunrise point','Viewpoint']
  ] };

  W.festivals = { label: 'Festivals', emoji: '🪔', pairs: [
    ['Diwali','Holi'],['Rakhi','Bhai Dooj'],['Ganesh Chaturthi','Navratri'],['Eid','Christmas'],['Pongal','Onam'],
    ['Ugadi','Gudi Padwa'],['Rangoli','Mehendi'],['Crackers','Sparklers'],['Diya','Candle'],['Dandiya','Garba'],
    ['Lohri','Baisakhi'],['Gift','Surprise'],['Sweets box','Dry fruits box'],['New Year','Birthday'],['Fireworks','Laser show']
  ] };

  W.music = { label: 'Music', emoji: '🎧', pairs: [
    ['Guitar','Violin'],['Playlist','Album'],['Concert','DJ night'],['Rap','Rock'],['Headphones','Earbuds'],
    ['Spotify','YouTube Music'],['Karaoke','Antakshari'],['Piano','Keyboard'],['Singer','Rapper'],['Drums','Tabla'],
    ['Remix','Cover'],['Lyrics','Poem'],['Radio','Podcast'],['Bass','Treble'],['Ringtone','Caller tune']
  ] };

  W.clothes = { label: 'Clothes', emoji: '👕', pairs: [
    ['Saree','Lehenga'],['Kurta','Sherwani'],['Jeans','Joggers'],['Sneakers','Sandals'],['Cap','Beanie'],
    ['Hoodie','Jacket'],['Sunglasses','Spectacles'],['Perfume','Deodorant'],['Bangles','Earrings'],['Shorts','Capris'],
    ['Dhoti','Lungi'],['Chappal','Slippers'],['Tie','Scarf'],['Backpack','Handbag'],['T-shirt','Polo']
  ] };

  W.south = { label: 'South India', emoji: '🥥', pairs: [
    ['Filter coffee','Masala chai'],['Bisi Bele Bath','Sambar Rice'],['Mysore Pak','Mysore Masala Dosa'],['Idli','Vada'],['Kerala','Karnataka'],
    ['Coconut','Banana leaf'],['Filter kaapi','Badam milk'],['Chutney','Sambar'],['Rasam','Tomato soup'],['Bengaluru','Chennai'],
    ['Auto','Cab'],['Beach','Backwaters'],['Jasmine','Marigold'],['Mysore Palace','Hampi'],['Kathakali','Bharatanatyam']
  ] };

  W.school = { label: 'School & college', emoji: '🎒', pairs: [
    ['Principal','Warden'],['Attendance','Marks'],['Bench','Desk'],['Chalk','Marker'],['Lab','Library'],
    ['Notes','Textbook'],['Viva','Written exam'],['Fresher’s party','Farewell'],['Placement','Internship'],['Hostel mess','Canteen'],
    ['Backbencher','Topper'],['Uniform','ID card'],['Sports day','Annual day'],['Group project','Presentation'],['Last night study','Early morning study']
  ] };

  W.tech = W.tech || { label: 'Tech', emoji: '💻', pairs: [] };
  Array.prototype.push.apply(W.tech.pairs, [
    ['Android','iPhone'],['Charger','Power bank'],['Bluetooth','Hotspot'],['Gmail','Outlook'],['Zomato','Swiggy'],
    ['Instagram','Snapchat'],['Google','ChatGPT'],['Phone cover','Screen guard'],['PUBG','Free Fire'],['UPI','Credit card']
  ]);
})();
