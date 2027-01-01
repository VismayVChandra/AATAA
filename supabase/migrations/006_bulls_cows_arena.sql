-- 006_bulls_cows_arena.sql
-- Bulls & Cows — Multiplayer Arena.
-- There is no custom server: Postgres functions (SECURITY DEFINER) ARE the
-- trusted server. Clients never read rooms/players/guesses/words directly
-- (RLS + no grants); every action goes through the bc_* RPCs, which validate
-- room membership with a per-player token and compute bulls/cows/winners here.
-- The secret word is stored server-side only and is returned by bc_get_state
-- solely after the round ends.

-- ============ dictionary (server-only, isograms) ============
-- NOTE: Postgres CHECK constraints cannot contain subqueries, so the
-- no-repeated-letters rule is enforced by the trigger below (and by the
-- seed SELECT's WHERE filter).
create table if not exists public.bc_words (
  id bigserial primary key,
  word text not null unique,
  constraint bc_word_format check (word ~ '^[a-z]{4,6}$')
);

create or replace function public.bc_word_isogram_check()
returns trigger
language plpgsql as $$
begin
  if (select count(distinct c) from regexp_split_to_table(NEW.word, '') c) <> length(NEW.word) then
    raise exception 'bc_words.word must have no repeated letters: %', NEW.word;
  end if;
  return NEW;
end; $$;

drop trigger if exists bc_word_isogram_trg on public.bc_words;
create trigger bc_word_isogram_trg
  before insert or update on public.bc_words
  for each row execute function public.bc_word_isogram_check();

-- Candidate list is deliberately generous; the SELECT filter drops any
-- accidental repeated-letter word so only valid isograms are stored.
insert into public.bc_words (word)
select lower(w) from (values
  -- 4 letters
  ('able'),('acid'),('aged'),('also'),('amid'),('army'),('aunt'),('auto'),('back'),('bake'),
  ('bald'),('band'),('bank'),('bare'),('barn'),('base'),('bath'),('bead'),('beak'),('beam'),
  ('bean'),('bear'),('beat'),('belt'),('best'),('bike'),('bird'),('blow'),('blue'),('blur'),
  ('boat'),('body'),('boil'),('bold'),('bone'),('bore'),('born'),('bowl'),('bulk'),('burn'),
  ('cake'),('calm'),('camp'),('card'),('care'),('carp'),('cart'),('case'),('cash'),('cave'),
  ('chef'),('chin'),('chip'),('city'),('clam'),('clay'),('clip'),('club'),('clue'),('coal'),
  ('coat'),('code'),('coil'),('cold'),('come'),('cone'),('cope'),('copy'),('cord'),('core'),
  ('corn'),('cost'),('crew'),('crop'),('crow'),('cube'),('cure'),('curl'),('cute'),('damp'),
  ('dare'),('dark'),('darn'),('dart'),('date'),('dawn'),('deal'),('dear'),('debt'),('desk'),
  ('dial'),('dice'),('diet'),('dime'),('dine'),('dirt'),('dish'),('dock'),('dome'),('done'),
  ('dose'),('down'),('drag'),('draw'),('drew'),('drop'),('drum'),('duck'),('duct'),('duel'),
  ('duet'),('dusk'),('dust'),('duty'),('each'),('earl'),('earn'),('east'),('easy'),('edit'),
  ('emit'),('epic'),('evil'),('exam'),('exit'),('face'),('fact'),('fade'),('fail'),('fair'),
  ('fake'),('fame'),('fang'),('farm'),('fast'),('fate'),('fawn'),('fear'),('feat'),('felt'),
  ('fern'),('file'),('film'),('find'),('fine'),('fire'),('firm'),('fish'),('fist'),('five'),
  ('flag'),('flat'),('flaw'),('flew'),('flip'),('flow'),('foam'),('foil'),('fold'),('folk'),
  ('fond'),('font'),('ford'),('fore'),('fork'),('form'),('fort'),('foul'),('four'),('fowl'),
  ('frog'),('from'),('fuel'),('fund'),('funk'),('fuse'),('gain'),('gait'),('game'),('gasp'),
  ('gate'),('gave'),('gaze'),('gear'),('gift'),('girl'),('give'),('glad'),('glow'),('glue'),
  ('goal'),('goat'),('goes'),('gold'),('golf'),('gone'),('gown'),('grab'),('grad'),('gray'),
  ('grew'),('grid'),('grim'),('grin'),('grip'),('grow'),('gulf'),('gust'),('hail'),('hair'),
  ('half'),('halo'),('halt'),('hand'),('hang'),('hard'),('hare'),('harm'),('harp'),('hate'),
  ('haul'),('have'),('hawk'),('head'),('heal'),('heap'),('hear'),('heat'),('held'),('helm'),
  ('help'),('herb'),('herd'),('hero'),('hide'),('hike'),('hint'),('hire'),('hold'),('hole'),
  ('holy'),('home'),('hone'),('honk'),('hope'),('horn'),('hose'),('host'),('hour'),('howl'),
  ('huge'),('hunt'),('hurt'),('icon'),('idea'),('idle'),('inch'),('into'),('iron'),('item'),
  ('jail'),('join'),('joke'),('jolt'),('jump'),('junk'),('jury'),('just'),('kept'),('kind'),
  ('king'),('kite'),('knew'),('knit'),('knot'),('know'),('lace'),('lack'),('lady'),('laid'),
  ('lair'),('lake'),('lamb'),('lame'),('lamp'),('land'),('lane'),('lark'),('last'),('late'),
  ('lawn'),('lazy'),('lead'),('leaf'),('leak'),('lean'),('leap'),('left'),('lend'),('lens'),
  ('lent'),('lice'),('lick'),('life'),('lift'),('like'),('limb'),('lime'),('line'),('link'),
  ('lion'),('list'),('live'),('load'),('loaf'),('loan'),('lock'),('loft'),('lone'),('long'),
  ('lord'),('lore'),('lose'),('lost'),('loud'),('love'),('luck'),('lump'),('lung'),('lure'),
  ('lurk'),('lush'),('made'),('maid'),('mail'),('main'),('make'),('male'),('malt'),('many'),
  ('mark'),('mars'),('mask'),('mate'),('math'),('maze'),('meal'),('mean'),('meat'),('melt'),
  ('mend'),('menu'),('mesh'),('mild'),('mile'),('milk'),('mind'),('mine'),('mint'),('mist'),
  ('moan'),('moat'),('mock'),('mode'),('mold'),('mole'),('monk'),('more'),('moth'),('move'),
  ('much'),('mule'),('muse'),('mush'),('must'),('mute'),('myth'),('nail'),('name'),('navy'),
  ('near'),('neat'),('neck'),('nest'),('news'),('next'),('nice'),('node'),('norm'),('nose'),
  ('note'),('obey'),('okay'),('once'),('only'),('onto'),('open'),('oral'),('oven'),('over'),
  ('pace'),('pack'),('pact'),('page'),('paid'),('pain'),('pair'),('pale'),('palm'),('pane'),
  ('park'),('part'),('past'),('path'),('pave'),('pawn'),('peak'),('pear'),('peas'),('peat'),
  ('peck'),('pelt'),('perk'),('perm'),('pest'),('pick'),('pier'),('pile'),('pine'),('ping'),
  ('pink'),('pint'),('plan'),('play'),('plea'),('plot'),('plow'),('plug'),('plum'),('plus'),
  ('poem'),('poet'),('poke'),('pole'),('pond'),('pony'),('pork'),('port'),('pose'),('post'),
  ('pour'),('pram'),('pray'),('prey'),('prim'),('prod'),('prom'),('prow'),('punt'),('pure'),
  ('push'),('quit'),('quiz'),('race'),('rack'),('raft'),('rage'),('raid'),('rail'),('rain'),
  ('rake'),('ramp'),('rang'),('rank'),('rant'),('rate'),('rave'),('read'),('real'),('ream'),
  ('reap'),('rent'),('rest'),('rice'),('rich'),('ride'),('ring'),('riot'),('ripe'),('rise'),
  ('risk'),('road'),('roam'),('robe'),('rock'),('rode'),('role'),('rope'),('rose'),('rosy'),
  ('rude'),('ruin'),('rule'),('rune'),('rung'),('runt'),('rush'),('rust'),('sack'),('safe'),
  ('sage'),('said'),('sail'),('sake'),('sale'),('salt'),('same'),('sand'),('sane'),('sang'),
  ('sank'),('sari'),('sash'),('save'),('scan'),('scar'),('seal'),('seam'),('sear'),('seat'),
  ('sect'),('self'),('send'),('sent'),('sewn'),('shag'),('sham'),('shed'),('shin'),('ship'),
  ('shoe'),('shop'),('shot'),('show'),('shut'),('sick'),('side'),('sign'),('silk'),('silo'),
  ('sing'),('sink'),('site'),('size'),('skid'),('skim'),('skin'),('skip'),('slab'),('slam'),
  ('slap'),('slat'),('sled'),('slim'),('slip'),('slit'),('slot'),('slow'),('slug'),('slum'),
  ('slur'),('smog'),('smug'),('snap'),('snip'),('snit'),('snow'),('snug'),('soak'),('soap'),
  ('soar'),('sock'),('soda'),('sofa'),('soft'),('soil'),('sold'),('sole'),('some'),('song'),
  ('sore'),('sort'),('soul'),('soup'),('sour'),('sown'),('span'),('spar'),('spat'),('spec'),
  ('sped'),('spin'),('spit'),('spot'),('spry'),('spur'),('stab'),('stag'),('star'),('stay'),
  ('stem'),('step'),('stew'),('stir'),('stop'),('stub'),('stud'),('stun'),('such'),('suck'),
  ('suit'),('sulk'),('sure'),('surf'),('swan'),('swap'),('swat'),('sway'),('swim'),('tack'),
  ('tact'),('tail'),('take'),('tale'),('talk'),('tame'),('tank'),('tape'),('task'),('taxi'),
  ('team'),('tear'),('teas'),('tech'),('tell'),('tend'),('term'),('tern'),('text'),('than'),
  ('thaw'),('them'),('then'),('they'),('thin'),('this'),('thud'),('thus'),('tick'),('tide'),
  ('tidy'),('tied'),('tier'),('tile'),('tilt'),('time'),('tine'),('tiny'),('tire'),('toad'),
  ('toil'),('told'),('tomb'),('tome'),('tone'),('tong'),('tore'),('torn'),('tort'),('tour'),
  ('town'),('tram'),('trap'),('tray'),('trek'),('trim'),('trio'),('trip'),('trod'),('true'),
  ('tube'),('tuck'),('tuft'),('tune'),('turn'),('tusk'),('twin'),('twit'),('type'),('typo'),
  ('ugly'),('undo'),('unit'),('unto'),('upon'),('urge'),('used'),('user'),('vain'),('vale'),
  ('vamp'),('vane'),('vary'),('vase'),('vast'),('veal'),('veil'),('vein'),('vent'),('verb'),
  ('very'),('vest'),('veto'),('vial'),('vice'),('view'),('vine'),('visa'),('void'),('volt'),
  ('vote'),('wade'),('wage'),('wail'),('wait'),('wake'),('walk'),('wand'),('want'),('ward'),
  ('warm'),('warn'),('wart'),('wary'),('wash'),('wasp'),('wave'),('wavy'),('weak'),('weal'),
  ('wear'),('wean'),('weld'),('welt'),('went'),('wept'),('were'),('west'),('wham'),('what'),
  ('when'),('whet'),('whip'),('whir'),('whit'),('whom'),('whop'),('wick'),('wide'),('wife'),
  ('wild'),('wilt'),('wimp'),('wind'),('wine'),('wing'),('wink'),('wipe'),('wire'),('wise'),
  ('wish'),('wisp'),('with'),('wive'),('woke'),('wolf'),('womb'),('word'),('wore'),('work'),
  ('worm'),('worn'),('wort'),('wrap'),('wren'),('writ'),('yard'),('yarn'),('yawn'),('year'),
  ('yell'),('yelp'),('yolk'),('yore'),('yowl'),('yuck'),('zero'),('zest'),('zinc'),('zone')
) v(w)
where w ~ '^[a-z]{4}$'
  and (select count(distinct c) from regexp_split_to_table(w, '') c) = 4
on conflict (word) do nothing;

-- 5-letter curated isograms
insert into public.bc_words (word)
select lower(w) from (values
  ('about'),('above'),('abuse'),('actor'),('acute'),('admit'),('adopt'),('adore'),('after'),('agent'),
  ('agile'),('along'),('amber'),('angel'),('anger'),('angle'),('angry'),('ankle'),('antic'),('anvil'),
  ('apron'),('argue'),('arose'),('audio'),('audit'),('avoid'),('awake'),('award'),('aware'),('bacon'),
  ('badge'),('badly'),('baker'),('basic'),('basin'),('batch'),('beach'),('beard'),('beast'),('begin'),
  ('being'),('below'),('bench'),('birth'),('black'),('blade'),('blame'),('bland'),('blank'),('blast'),
  ('blaze'),('blend'),('blind'),('block'),('blond'),('board'),('boast'),('bonus'),('brain'),('brake'),
  ('brand'),('brave'),('bread'),('break'),('brick'),('bride'),('brief'),('bring'),('broad'),('broke'),
  ('brown'),('brush'),('build'),('built'),('bunch'),('burst'),('buyer'),('cable'),('camel'),('candy'),
  ('canoe'),('cargo'),('carve'),('cause'),('chain'),('chair'),('chalk'),('charm'),('chart'),('chase'),
  ('cheap'),('cheat'),('chest'),('chief'),('child'),('china'),('chunk'),('civil'),('claim'),('clamp'),
  ('clash'),('clean'),('clear'),('clerk'),('click'),('cliff'),('climb'),('cling'),('cloak'),('clock'),
  ('clone'),('close'),('cloth'),('cloud'),('clout'),('clown'),('coach'),('coast'),('cobra'),('comet'),
  ('comic'),('coral'),('couch'),('cough'),('could'),('count'),('court'),('cover'),('crack'),('craft'),
  ('crane'),('crash'),('crazy'),('cream'),('crime'),('crisp'),('crowd'),('crown'),('crude'),('crush'),
  ('curve'),('daily'),('dairy'),('dance'),('dealt'),('death'),('debut'),('decay'),('decor'),('delay'),
  ('delta'),('demon'),('depth'),('derby'),('devil'),('diary'),('dirty'),('doubt'),('dough'),('draft'),
  ('drain'),('drama'),('drank'),('dream'),('dried'),('drift'),('drill'),('drink'),('drive'),('drone'),
  ('dwarf'),('dwell'),('dying'),('eagle'),('early'),('earth'),('eight'),('elbow'),('elder'),('elect'),
  ('email'),('empty'),('enemy'),('enjoy'),('entry'),('equal'),('event'),('every'),('exact'),('exist'),
  ('extra'),('faint'),('faith'),('false'),('fancy'),('fatal'),('fault'),('favor'),('feast'),('fence'),
  ('feral'),('fetch'),('fiber'),('field'),('fiend'),('fiery'),('fight'),('final'),('first'),('flame'),
  ('flash'),('flask'),('flesh'),('flick'),('float'),('flock'),('flour'),('fluid'),('flush'),('focal'),
  ('focus'),('force'),('forge'),('forth'),('forum'),('found'),('frame'),('frank'),('fraud'),('fresh'),
  ('front'),('frost'),('fruit'),('fully'),('giant'),('given'),('gleam'),('glide'),('globe'),('glory'),
  ('glove'),('grace'),('grade'),('grain'),('grand'),('grant'),('grape'),('graph'),('grasp'),('grave'),
  ('great'),('grief'),('grill'),('grind'),('groan'),('group'),('grove'),('grown'),('guard'),('guest'),
  ('guide'),('guild'),('guilt'),('habit'),('hairy'),('handy'),('harsh'),('heart'),('heavy'),('hedge'),
  ('hence'),('honey'),('honor'),('horse'),('hotel'),('house'),('human'),('humid'),('humor'),('ideal'),
  ('image'),('imply'),('index'),('input'),('irony'),('issue'),('ivory'),('jewel'),('joint'),('joker'),
  ('judge'),('juice'),('knife'),('known'),('label'),('labor'),('large'),('laser'),('later'),('laugh'),
  ('layer'),('learn'),('lease'),('least'),('leave'),('legal'),('lemon'),('light'),('liver'),('lodge'),
  ('logic'),('loose'),('lover'),('lower'),('loyal'),('lucky'),('lunch'),('magic'),('major'),('maker'),
  ('manor'),('maple'),('march'),('match'),('maybe'),('mayor'),('medal'),('media'),('mercy'),('merit'),
  ('metal'),('midst'),('might'),('minor'),('minus'),('model'),('money'),('month'),('moral'),('mount'),
  ('mouse'),('mouth'),('movie'),('music'),('naive'),('nasty'),('naval'),('nerve'),('never'),('night'),
  ('noble'),('noise'),('north'),('novel'),('nurse'),('ocean'),('often'),('olive'),('onset'),('opera'),
  ('orbit'),('order'),('organ'),('other'),('ought'),('outer'),('owner'),('paint'),('panel'),('panic'),
  ('party'),('paste'),('patch'),('pause'),('peace'),('peach'),('pearl'),('pedal'),('penny'),('phase'),
  ('phone'),('photo'),('piano'),('piece'),('pilot'),('pinch'),('pitch'),('pivot'),('place'),('plain'),
  ('plane'),('plant'),('plate'),('plaza'),('plead'),('pluck'),('point'),('polar'),('porch'),('pound'),
  ('power'),('price'),('pride'),('prime'),('print'),('prior'),('prize'),('probe'),('proud'),('prove'),
  ('proxy'),('pulse'),('punch'),('pupil'),('queen'),('query'),('quest'),('quick'),('quiet'),('quilt'),
  ('quite'),('quote'),('radio'),('raise'),('ranch'),('range'),('rapid'),('ratio'),('reach'),('react'),
  ('ready'),('realm'),('rebel'),('reign'),('relax'),('relay'),('renew'),('reply'),('rider'),('ridge'),
  ('rifle'),('right'),('rigid'),('rival'),('robot'),('rocky'),('roman'),('rough'),('round'),('route'),
  ('royal'),('saint'),('salad'),('sauce'),('scale'),('scare'),('scene'),('scent'),('scope'),('score'),
  ('scorn'),('scout'),('scrap'),('sense'),('serve'),('setup'),('seven'),('shade'),('shaft'),('shake'),
  ('shame'),('shape'),('share'),('shark'),('sharp'),('shave'),('shear'),('shelf'),('shift'),('shine'),
  ('shirt'),('shock'),('shore'),('short'),('shout'),('shown'),('sight'),('since'),('sixth'),('sixty'),
  ('skate'),('skill'),('skirt'),('skull'),('slave'),('sleep'),('slice'),('slide'),('slope'),('small'),
  ('smart'),('smile'),('smoke'),('snake'),('sneak'),('solar'),('solid'),('solve'),('sound'),('south'),
  ('space'),('spare'),('spark'),('speak'),('spear'),('spend'),('spice'),('spicy'),('spine'),('split'),
  ('spoke'),('sport'),('spray'),('squad'),('stack'),('stage'),('stair'),('stake'),('stale'),('stamp'),
  ('stand'),('stare'),('steak'),('steal'),('steam'),('stern'),('stick'),('stock'),('stone'),('store'),
  ('storm'),('story'),('stove'),('straw'),('strip'),('stuck'),('study'),('style'),('sugar'),('suite'),
  ('super'),('surge'),('sweet'),('swept'),('swift'),('swing'),('sword'),('sworn'),('syrup'),('table'),
  ('taken'),('teach'),('tempo'),('tenth'),('thank'),('theme'),('thick'),('thief'),('thigh'),('thing'),
  ('think'),('third'),('thorn'),('those'),('threw'),('throw'),('thumb'),('tiger'),('timer'),('tired'),
  ('today'),('token'),('topic'),('torch'),('touch'),('tough'),('tower'),('toxic'),('trace'),('track'),
  ('trade'),('trail'),('train'),('trash'),('tread'),('trend'),('trial'),('tribe'),('trick'),('tried'),
  ('truck'),('truly'),('trunk'),('trust'),('truth'),('tulip'),('tumor'),('twice'),('twist'),('ultra'),
  ('uncle'),('under'),('union'),('unite'),('unity'),('until'),('upset'),('urban'),('usage'),('usual'),
  ('valid'),('value'),('valve'),('vapor'),('vault'),('vegan'),('venom'),('venue'),('verse'),('video'),
  ('vigor'),('vinyl'),('viola'),('viral'),('virus'),('visit'),('vital'),('vocal'),('voice'),('voter'),
  ('wagon'),('waist'),('waste'),('watch'),('water'),('weave'),('wedge'),('weird'),('whale'),('wheat'),
  ('wheel'),('where'),('which'),('while'),('white'),('whole'),('whose'),('width'),('woman'),('world'),
  ('worth'),('would'),('wound'),('woven'),('wrath'),('wreck'),('wrist'),('write'),('wrong'),('yacht'),
  ('yearn'),('yield'),('young'),('youth'),('zebra'),('zesty'),('zonal')
) v(w)
where w ~ '^[a-z]{5}$'
  and (select count(distinct c) from regexp_split_to_table(w, '') c) = 5
on conflict (word) do nothing;

-- 6-letter curated isograms
insert into public.bc_words (word)
select lower(w) from (values
  ('action'),('almost'),('answer'),('around'),('aspect'),('author'),('beauty'),('behind'),('beyond'),
  ('bought'),('branch'),('breath'),('bridge'),('bright'),('broken'),('budget'),('carbon'),('castle'),
  ('change'),('charge'),('client'),('closed'),('column'),('comedy'),('coming'),('county'),('couple'),
  ('course'),('credit'),('custom'),('danger'),('design'),('detail'),('direct'),('domain'),('double'),
  ('dragon'),('during'),('easily'),('eating'),('editor'),('employ'),('enough'),('ethnic'),('expand'),
  ('export'),('fabric'),('facing'),('factor'),('failed'),('fairly'),('family'),('famous'),('father'),
  ('favour'),('figure'),('filter'),('finger'),('finish'),('fiscal'),('flight'),('flower'),('forest'),
  ('forget'),('formal'),('format'),('foster'),('fourth'),('friend'),('frozen'),('garden'),('gather'),
  ('genius'),('golden'),('govern'),('ground'),('growth'),('guilty'),('handle'),('hardly'),('honest'),
  ('hostel'),('hunger'),('hunter'),('impact'),('import'),('income'),('inform'),('injury'),('inmate'),
  ('insect'),('invest'),('island'),('itself'),('junior'),('kidney'),('labour'),('launch'),('lawyer'),
  ('layout'),('legacy'),('length'),('liquid'),('listen'),('lizard'),('locate'),('losing'),('magnet'),
  ('mainly'),('marble'),('margin'),('market'),('master'),('mature'),('method'),('middle'),('minute'),
  ('mobile'),('modern'),('modest'),('monkey'),('mostly'),('mother'),('moving'),('muscle'),('myself'),
  ('native'),('nature'),('nearby'),('nearly'),('nights'),('normal'),('notice'),('notion'),('number'),
  ('object'),('obtain'),('orange'),('oxygen'),('parent'),('parish'),('partly'),('pastor'),('patrol'),
  ('pencil'),('period'),('permit'),('person'),('phrase'),('planet'),('plenty'),('pocket'),('poetry'),
  ('police'),('policy'),('polite'),('powder'),('praise'),('priest'),('prince'),('prison'),('profit'),
  ('public'),('punish'),('quartz'),('random'),('rating'),('reason'),('recent'),('record'),('reduce'),
  ('reform'),('refuse'),('regard'),('region'),('remind'),('remote'),('rental'),('rescue'),('result'),
  ('retail'),('retain'),('return'),('reward'),('ritual'),('robust'),('rocket'),('sacred'),('safety'),
  ('sailor'),('sample'),('satire'),('saving'),('scared'),('script'),('search'),('second'),('sector'),
  ('secure'),('select'),('senior'),('shadow'),('shaken'),('shaped'),('shield'),('shined'),('should'),
  ('shower'),('signal'),('silent'),('silver'),('simple'),('single'),('sketch'),('slogan'),('social'),
  ('socket'),('solemn'),('solver'),('sorted'),('source'),('soviet'),('speech'),('spirit'),('spoken'),
  ('sponge'),('spread'),('spring'),('square'),('stable'),('stance'),('strain'),('strand'),('stream'),
  ('strict'),('strike'),('string'),('stripe'),('stroke'),('strong'),('struck'),('studio'),('stupid'),
  ('submit'),('subtle'),('suited'),('superb'),('surely'),('survey'),('switch'),('symbol'),('tablet'),
  ('tackle'),('talent'),('target'),('temple'),('thanks'),('theory'),('though'),('thread'),('thrive'),
  ('throne'),('thrown'),('timber'),('tongue'),('torque'),('toward'),('tragic'),('travel'),('trench'),
  ('trendy'),('tribal'),('trophy'),('trying'),('turkey'),('twelve'),('twenty'),('unable'),('united'),
  ('unlike'),('update'),('upload'),('urgent'),('vacant'),('vanish'),('varied'),('vendor'),('verbal'),
  ('verify'),('versus'),('victor'),('violet'),('virtue'),('vision'),('visual'),('volume'),('voyage'),
  ('waiter'),('wander'),('warmth'),('wealth'),('weapon'),('weight'),('wicked'),('widely'),('widget'),
  ('winter'),('wisdom'),('wizard'),('wonder'),('worthy'),('writer'),('yogurt'),('zephyr')
) v(w)
where w ~ '^[a-z]{6}$'
  and (select count(distinct c) from regexp_split_to_table(w, '') c) = 6
on conflict (word) do nothing;

-- ============ rooms / players / guesses ============
create table if not exists public.bc_rooms (
  code         text primary key,
  host_token   uuid not null,
  difficulty   text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  status       text not null default 'lobby' check (status in ('lobby','playing','ended')),
  secret       text,
  word_len     int not null default 5,
  max_guesses  int not null default 10,
  started_at   timestamptz,
  ends_at      timestamptz,
  winner_id    uuid,
  created_at   timestamptz not null default now()
);

create table if not exists public.bc_players (
  id           uuid primary key default gen_random_uuid(),
  room_code    text not null references public.bc_rooms(code) on delete cascade,
  token        uuid not null unique default gen_random_uuid(),
  name         text not null,
  emoji        text not null default '🐂',
  is_host      boolean not null default false,
  ready        boolean not null default false,
  guesses      int not null default 0,
  solved       boolean not null default false,
  solved_at    timestamptz,
  finish_ms    int,
  best_bulls   int not null default 0,
  best_cows    int not null default 0,
  total_bulls  int not null default 0,
  last_seen    timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create index if not exists bc_players_room on public.bc_players(room_code);

create table if not exists public.bc_guesses (
  id          bigserial primary key,
  room_code   text not null references public.bc_rooms(code) on delete cascade,
  player_id   uuid not null references public.bc_players(id) on delete cascade,
  guess       text not null,
  bulls       int not null,
  cows        int not null,
  created_at  timestamptz not null default now(),
  unique (player_id, guess)
);
create index if not exists bc_guesses_player on public.bc_guesses(player_id);

-- Lock every table from direct browser access; all access is via the definer RPCs.
alter table public.bc_words   enable row level security;
alter table public.bc_rooms   enable row level security;
alter table public.bc_players enable row level security;
alter table public.bc_guesses enable row level security;
revoke all on public.bc_words, public.bc_rooms, public.bc_players, public.bc_guesses from anon, authenticated;

-- ============ helpers ============
create or replace function public.bc_pick_code() returns text
language plpgsql as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out text; i int;
begin
  loop
    out := '';
    for i in 1..4 loop
      out := out || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    if not exists (select 1 from public.bc_rooms where code = out) then return out; end if;
  end loop;
end; $$;

create or replace function public.bc_cleanup_stale() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.bc_rooms
  where created_at < now() - interval '12 hours'
     or (status = 'ended' and coalesce(ends_at, created_at) < now() - interval '6 hours');
end; $$;

-- ============ create / join / leave ============
create or replace function public.bc_create_room(p_name text, p_emoji text, p_difficulty text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_code text := public.bc_pick_code();
  v_token uuid := gen_random_uuid();
  v_pid uuid := gen_random_uuid();
  v_diff text := coalesce(p_difficulty, 'medium');
begin
  perform public.bc_cleanup_stale();
  if v_diff not in ('easy','medium','hard') then v_diff := 'medium'; end if;
  insert into public.bc_rooms(code, host_token, difficulty, status, word_len, max_guesses)
  values (v_code, v_token, v_diff, 'lobby',
          case v_diff when 'easy' then 4 when 'hard' then 6 else 5 end,
          case v_diff when 'hard' then 12 else 10 end);
  insert into public.bc_players(id, room_code, token, name, emoji, is_host, ready)
  values (v_pid, v_code, v_token, left(coalesce(nullif(trim(p_name),''), 'Host'), 24),
          left(coalesce(p_emoji, '🐂'), 8), true, true);
  return jsonb_build_object('code', v_code, 'playerId', v_pid, 'token', v_token);
end; $$;

create or replace function public.bc_join_room(p_code text, p_name text, p_emoji text, p_token text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_room public.bc_rooms;
  v_player public.bc_players;
  v_token uuid;
  v_pid uuid;
begin
  select * into v_room from public.bc_rooms where code = upper(trim(p_code));
  if not found then raise exception 'Room not found. Check the code.'; end if;

  -- reconnecting member?
  if p_token is not null then
    select * into v_player from public.bc_players
      where room_code = v_room.code and token = p_token::uuid;
    if found then
      update public.bc_players set last_seen = now(),
        name = left(coalesce(nullif(trim(p_name),''), name), 24),
        emoji = left(coalesce(p_emoji, emoji), 8)
      where id = v_player.id returning * into v_player;
      return jsonb_build_object('code', v_room.code, 'playerId', v_player.id, 'token', v_player.token, 'rejoined', true);
    end if;
  end if;

  if v_room.status <> 'lobby' then raise exception 'That game has already started.'; end if;
  if (select count(*) from public.bc_players where room_code = v_room.code) >= 8 then
    raise exception 'Room is full (8 players max).';
  end if;

  v_token := gen_random_uuid(); v_pid := gen_random_uuid();
  insert into public.bc_players(id, room_code, token, name, emoji, is_host, ready)
  values (v_pid, v_room.code, v_token, left(coalesce(nullif(trim(p_name),''), 'Player'), 24),
          left(coalesce(p_emoji, '🐂'), 8), false, false)
  returning * into v_player;
  return jsonb_build_object('code', v_room.code, 'playerId', v_pid, 'token', v_token, 'rejoined', false);
end; $$;

create or replace function public.bc_leave_room(p_code text, p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_room public.bc_rooms;
  v_player public.bc_players;
  v_next public.bc_players;
begin
  select * into v_room from public.bc_rooms where code = upper(trim(p_code));
  if not found then return jsonb_build_object('ok', true); end if;
  select * into v_player from public.bc_players where room_code = v_room.code and token = p_token::uuid;
  if not found then return jsonb_build_object('ok', true); end if;

  delete from public.bc_players where id = v_player.id;

  if v_player.is_host then
    select * into v_next from public.bc_players where room_code = v_room.code order by created_at asc limit 1;
    if found then
      update public.bc_players set is_host = true where id = v_next.id;
      update public.bc_rooms set host_token = v_next.token where code = v_room.code;
    else
      delete from public.bc_rooms where code = v_room.code;  -- cascades players/guesses
    end if;
  end if;
  return jsonb_build_object('ok', true);
end; $$;

-- ============ lobby controls ============
create or replace function public.bc_set_ready(p_code text, p_token text, p_ready boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_p public.bc_players;
begin
  update public.bc_players set ready = p_ready, last_seen = now()
  where room_code = upper(trim(p_code)) and token = p_token::uuid
  returning * into v_p;
  if not found then raise exception 'You are not in this room.'; end if;
  return jsonb_build_object('ok', true, 'ready', v_p.ready);
end; $$;

create or replace function public.bc_set_difficulty(p_code text, p_token text, p_difficulty text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_room public.bc_rooms; v_p public.bc_players;
begin
  select * into v_room from public.bc_rooms where code = upper(trim(p_code));
  select * into v_p from public.bc_players where room_code = v_room.code and token = p_token::uuid;
  if not found or not v_p.is_host then raise exception 'Only the host can change difficulty.'; end if;
  if v_room.status <> 'lobby' then raise exception 'Difficulty is locked once the game starts.'; end if;
  if p_difficulty not in ('easy','medium','hard') then raise exception 'Unknown difficulty.'; end if;
  update public.bc_rooms set difficulty = p_difficulty,
    word_len = case p_difficulty when 'easy' then 4 when 'hard' then 6 else 5 end,
    max_guesses = case p_difficulty when 'hard' then 12 else 10 end
  where code = v_room.code;
  return jsonb_build_object('ok', true);
end; $$;

-- ============ round lifecycle ============
create or replace function public.bc_finish(p_code text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_room public.bc_rooms;
  v_winner uuid;
  v_top record;
  v_tie int;
begin
  select * into v_room from public.bc_rooms where code = p_code for update;
  if not found or v_room.status <> 'playing' then return; end if;

  -- 1) earliest correct solver
  select id into v_winner from public.bc_players
    where room_code = p_code and solved = true
    order by solved_at asc nulls last limit 1;

  -- 2) nobody solved: best bulls, fewest guesses, cumulative bulls; detect tie
  if v_winner is null then
    select * into v_top from public.bc_players
      where room_code = p_code
      order by best_bulls desc, guesses asc, total_bulls desc, created_at asc
      limit 1;
    if found then
      select count(*) into v_tie from public.bc_players
        where room_code = p_code
          and best_bulls = v_top.best_bulls and guesses = v_top.guesses
          and total_bulls = v_top.total_bulls;
      if v_tie <= 1 then v_winner := v_top.id; end if;  -- >1 => draw (winner stays null)
    end if;
  end if;

  update public.bc_rooms set status = 'ended', winner_id = v_winner, ends_at = now()
  where code = p_code;
end; $$;

create or replace function public.bc_start(p_code text, p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_room public.bc_rooms; v_p public.bc_players; v_secret text; v_ready int; v_total int; v_secs int;
begin
  select * into v_room from public.bc_rooms where code = upper(trim(p_code));
  if not found then raise exception 'Room not found.'; end if;
  select * into v_p from public.bc_players where room_code = v_room.code and token = p_token::uuid;
  if not found or not v_p.is_host then raise exception 'Only the host can start.'; end if;
  if v_room.status <> 'lobby' then raise exception 'The game has already started.'; end if;

  select count(*) into v_total from public.bc_players where room_code = v_room.code;
  select count(*) into v_ready from public.bc_players where room_code = v_room.code and ready = true;
  if v_total < 2 then raise exception 'Need at least 2 players.'; end if;
  if v_ready < 2 then raise exception 'At least 2 players must be ready.'; end if;

  select word into v_secret from public.bc_words where length(word) = v_room.word_len
    order by random() limit 1;
  if v_secret is null then raise exception 'No words available for this difficulty.'; end if;

  v_secs := case v_room.difficulty when 'easy' then 420 when 'hard' then 900 else 600 end;

  update public.bc_players set guesses=0, solved=false, solved_at=null, finish_ms=null,
    best_bulls=0, best_cows=0, total_bulls=0 where room_code = v_room.code;
  delete from public.bc_guesses where room_code = v_room.code;

  update public.bc_rooms set status='playing', secret=v_secret, started_at=now(),
    ends_at = now() + make_interval(secs => v_secs), winner_id=null
  where code = v_room.code;

  return jsonb_build_object('ok', true, 'endsAt', now() + make_interval(secs => v_secs));
end; $$;

create or replace function public.bc_rematch(p_code text, p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_p public.bc_players; v_room public.bc_rooms;
begin
  select * into v_room from public.bc_rooms where code = upper(trim(p_code));
  select * into v_p from public.bc_players where room_code = v_room.code and token = p_token::uuid;
  if not found or not v_p.is_host then raise exception 'Only the host can start another round.'; end if;
  if v_room.status <> 'ended' then raise exception 'Wait for the current round to finish.'; end if;
  -- back to lobby; everyone stays in the room and can ready up again
  update public.bc_rooms set status='lobby', secret=null, started_at=null, ends_at=null, winner_id=null
  where code = v_room.code;
  update public.bc_players set ready=false, guesses=0, solved=false, solved_at=null, finish_ms=null,
    best_bulls=0, best_cows=0, total_bulls=0 where room_code = v_room.code;
  delete from public.bc_guesses where room_code = v_room.code;
  return jsonb_build_object('ok', true);
end; $$;

-- ============ the authoritative guess ============
create or replace function public.bc_submit_guess(p_code text, p_token text, p_guess text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_room public.bc_rooms;
  v_p public.bc_players;
  v_guess text := lower(regexp_replace(coalesce(p_guess,''), '[^a-zA-Z]', '', 'g'));
  v_bulls int := 0; v_cows int := 0; i int;
  v_sec text; v_g char; v_s char;
  v_used int;
begin
  select * into v_room from public.bc_rooms where code = upper(trim(p_code));
  if not found then raise exception 'Room not found.'; end if;

  -- timeout finalisation is triggered by polling state too; guard here as well
  if v_room.status = 'playing' and v_room.ends_at is not null and now() > v_room.ends_at then
    perform public.bc_finish(v_room.code);
    select * into v_room from public.bc_rooms where code = v_room.code;
  end if;
  if v_room.status <> 'playing' then raise exception 'The round is over.'; end if;

  -- lock the player row so double submits from one client are serialised
  select * into v_p from public.bc_players
    where room_code = v_room.code and token = p_token::uuid for update;
  if not found then raise exception 'You are not in this room.'; end if;
  if v_p.solved then raise exception 'You already solved it!'; end if;
  if now() > v_room.ends_at then raise exception 'Time is up.'; end if;

  if length(v_guess) <> v_room.word_len then
    raise exception 'Your word must be % letters.', v_room.word_len;
  end if;
  if v_guess !~ '^[a-z]+$' then raise exception 'Letters only.'; end if;
  if (select count(distinct c) from regexp_split_to_table(v_guess,'') c) <> length(v_guess) then
    raise exception 'Use a word with no repeated letters.';
  end if;
  if exists (select 1 from public.bc_guesses where player_id = v_p.id and guess = v_guess) then
    raise exception 'You already tried that word.';
  end if;

  select count(*) into v_used from public.bc_guesses where player_id = v_p.id;
  if v_used >= v_room.max_guesses then raise exception 'No guesses left.'; end if;

  v_sec := v_room.secret;
  for i in 1..length(v_guess) loop
    v_g := substr(v_guess, i, 1); v_s := substr(v_sec, i, 1);
    if v_g = v_s then v_bulls := v_bulls + 1;
    elsif position(v_g in v_sec) > 0 then v_cows := v_cows + 1; end if;
  end loop;

  insert into public.bc_guesses(room_code, player_id, guess, bulls, cows)
  values (v_room.code, v_p.id, v_guess, v_bulls, v_cows);

  update public.bc_players set
    guesses = guesses + 1,
    best_bulls = greatest(best_bulls, v_bulls),
    best_cows = greatest(best_cows, v_cows),
    total_bulls = total_bulls + v_bulls,
    last_seen = now(),
    solved = (v_bulls = v_room.word_len),
    solved_at = case when v_bulls = v_room.word_len then now() else solved_at end,
    finish_ms = case when v_bulls = v_room.word_len
      then greatest(0, extract(epoch from (now() - v_room.started_at)) * 1000)::int else finish_ms end
  where id = v_p.id;

  -- first correct guess ends the round immediately
  if v_bulls = v_room.word_len then
    perform public.bc_finish(v_room.code);
  else
    -- everyone is either solved or out of guesses -> finish
    if not exists (
      select 1 from public.bc_players
      where room_code = v_room.code and solved = false and guesses < v_room.max_guesses
    ) then perform public.bc_finish(v_room.code); end if;
  end if;

  return jsonb_build_object('ok', true, 'bulls', v_bulls, 'cows', v_cows,
    'guesses', v_used + 1, 'maxGuesses', v_room.max_guesses);
end; $$;

-- ============ state read (the only thing clients poll) ============
create or replace function public.bc_get_state(p_code text, p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_room public.bc_rooms;
  v_me public.bc_players;
  v_players jsonb;
  v_guesses jsonb;
  v_ranking jsonb;
  v_secret text;
begin
  select * into v_room from public.bc_rooms where code = upper(trim(p_code));
  if not found then raise exception 'Room not found.'; end if;
  select * into v_me from public.bc_players where room_code = v_room.code and token = p_token::uuid;
  if not found then raise exception 'You are not in this room.'; end if;

  -- let the countdown expire authoritatively even if nobody submits
  if v_room.status = 'playing' and v_room.ends_at is not null and now() > v_room.ends_at then
    perform public.bc_finish(v_room.code);
    select * into v_room from public.bc_rooms where code = v_room.code;
  end if;

  select jsonb_agg(jsonb_build_object(
      'id', id, 'name', name, 'emoji', emoji, 'host', is_host, 'ready', ready,
      'guesses', guesses, 'solved', solved, 'bestBulls', best_bulls, 'bestCows', best_cows,
      'totalBulls', total_bulls, 'finishMs', finish_ms
    ) order by created_at asc)
  into v_players from public.bc_players where room_code = v_room.code;

  select jsonb_agg(jsonb_build_object(
      'guess', guess, 'bulls', bulls, 'cows', cows, 'at', created_at
    ) order by created_at asc)
  into v_guesses from public.bc_guesses where player_id = v_me.id;

  v_secret := case when v_room.status = 'ended' then v_room.secret else null end;

  if v_room.status = 'ended' then
    select jsonb_agg(x) into v_ranking from (
      select jsonb_build_object(
        'id', id, 'name', name, 'emoji', emoji, 'solved', solved, 'guesses', guesses,
        'bestBulls', best_bulls, 'totalBulls', total_bulls, 'finishMs', finish_ms,
        'rank', row_number() over (order by
          solved desc,
          case when solved then solved_at end asc nulls last,
          best_bulls desc, guesses asc, total_bulls desc, created_at asc)
      ) x
      from public.bc_players where room_code = v_room.code
    ) r;
  end if;

  return jsonb_build_object(
    'code', v_room.code, 'difficulty', v_room.difficulty, 'status', v_room.status,
    'length', v_room.word_len, 'maxGuesses', v_room.max_guesses,
    'startedAt', v_room.started_at, 'endsAt', v_room.ends_at, 'serverNow', now(),
    'winnerId', v_room.winner_id, 'secret', v_secret,
    'you', jsonb_build_object(
      'id', v_me.id, 'name', v_me.name, 'emoji', v_me.emoji, 'host', v_me.is_host,
      'ready', v_me.ready, 'guesses', v_me.guesses, 'solved', v_me.solved,
      'bestBulls', v_me.best_bulls, 'bestCows', v_me.best_cows, 'totalBulls', v_me.total_bulls,
      'finishMs', v_me.finish_ms),
    'players', coalesce(v_players, '[]'::jsonb),
    'guesses', coalesce(v_guesses, '[]'::jsonb),
    'ranking', v_ranking
  );
end; $$;

-- ============ grants ============
do $$
declare f text;
begin
  foreach f in array array[
    'bc_create_room(text,text,text)',
    'bc_join_room(text,text,text,text)',
    'bc_leave_room(text,text)',
    'bc_set_ready(text,text,boolean)',
    'bc_set_difficulty(text,text,text)',
    'bc_start(text,text)',
    'bc_submit_guess(text,text,text)',
    'bc_rematch(text,text)',
    'bc_get_state(text,text)'
  ] loop
    execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
end $$;
