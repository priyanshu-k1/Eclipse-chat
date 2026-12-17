const parse = (source) =>
  source.split('|').map((entry) => {
    const [char, ...names] = entry.trim().split(' ');
    return { char, names };
  });

export const EMOJI_CATEGORIES = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: '😀',
    emojis: parse(
      '😀 grinning|😃 smiley|😄 smile happy|😁 grin|😆 laughing|😅 sweat_smile|🤣 rofl|😂 joy lol|🙂 slight_smile|🙃 upside_down|😉 wink|😊 blush|😇 innocent angel|🥰 smiling_hearts|😍 heart_eyes|🤩 star_struck|😘 kissing_heart|😋 yum|😛 tongue|😜 wink_tongue|🤪 zany|🤑 money_mouth|🤗 hugs hug|🤭 giggle|🤫 shush|🤔 thinking|🤐 zipper_mouth|🤨 raised_eyebrow|😐 neutral|😑 expressionless|😶 no_mouth|😏 smirk|😒 unamused|🙄 eye_roll|😬 grimacing|😌 relieved|😔 pensive|😪 sleepy|😴 sleeping|😷 mask|🤒 sick|🤢 nauseated|🤮 vomiting|🥵 hot|🥶 cold|🥴 woozy|🤯 mind_blown|🤠 cowboy|🥳 partying party_face|😎 sunglasses cool|🤓 nerd|😕 confused|😟 worried|😮 open_mouth wow|😲 astonished|😳 flushed|🥺 pleading|😨 fearful|😰 anxious|😢 cry|😭 sob|😱 scream|😖 confounded|😞 disappointed sad|😓 sweat|😩 weary|😫 tired|🥱 yawn|😤 triumph|😡 rage|😠 angry|🤬 cursing|😈 smiling_imp|💀 skull|💩 poop|🤡 clown|👻 ghost|👽 alien|🤖 robot'
    ),
  },
  {
    id: 'people',
    label: 'People and gestures',
    icon: '👋',
    emojis: parse(
      '👋 wave hi|🤚 raised_back_of_hand|✋ raised_hand|🖖 vulcan|👌 ok_hand ok|🤌 pinched|🤏 pinch|✌️ victory peace|🤞 crossed_fingers|🤟 love_you|🤘 rock|🤙 call_me|👈 point_left|👉 point_right|👆 point_up|👇 point_down|👍 thumbsup +1 like|👎 thumbsdown -1|✊ fist|👊 punch|👏 clap|🙌 raised_hands|🫶 heart_hands|👐 open_hands|🤝 handshake|🙏 pray thanks|✍️ writing|💪 muscle|🧠 brain|👀 eyes|👁️ eye|👶 baby|🧑 person|👨 man|👩 woman|🧓 older_person|🤦 facepalm|🤷 shrug|🙋 raising_hand|🙇 bow|🏃 running|💃 dancer|🕺 man_dancing'
    ),
  },
  {
    id: 'nature',
    label: 'Animals and nature',
    icon: '🐶',
    emojis: parse(
      '🐶 dog|🐱 cat|🐭 mouse|🐹 hamster|🐰 rabbit|🦊 fox|🐻 bear|🐼 panda|🐨 koala|🐯 tiger|🦁 lion|🐮 cow|🐷 pig|🐸 frog|🐵 monkey_face|🙈 see_no_evil|🙉 hear_no_evil|🙊 speak_no_evil|🐔 chicken|🐧 penguin|🐦 bird|🦆 duck|🦅 eagle|🦉 owl|🐺 wolf|🐴 horse|🦄 unicorn|🐝 bee|🐛 bug|🦋 butterfly|🐌 snail|🐢 turtle|🐍 snake|🐙 octopus|🐠 fish|🐬 dolphin|🐳 whale|🦈 shark|🐘 elephant|🌵 cactus|🌲 evergreen|🌳 tree|🌴 palm_tree|🌱 seedling|🍀 clover|🍁 maple_leaf|🌹 rose|🌸 cherry_blossom|🌻 sunflower|🌞 sun_face|☀️ sunny|🌙 moon|🌑 new_moon|⭐ star|🌈 rainbow|☁️ cloud|🌧️ rain|⚡ zap|❄️ snowflake|🔥 fire|💧 droplet|🌊 ocean'
    ),
  },
  {
    id: 'food',
    label: 'Food and drink',
    icon: '🍔',
    emojis: parse(
      '🍎 apple|🍌 banana|🍉 watermelon|🍇 grapes|🍓 strawberry|🥭 mango|🍍 pineapple|🥥 coconut|🍅 tomato|🥑 avocado|🌽 corn|🌶️ chili|🍞 bread|🧀 cheese|🍳 egg|🥞 pancakes|🍗 poultry_leg|🍔 burger|🍟 fries|🍕 pizza|🌭 hotdog|🥪 sandwich|🌮 taco|🌯 burrito|🍝 spaghetti|🍜 ramen|🍛 curry|🍚 rice|🍣 sushi|🍦 icecream|🍩 doughnut|🍪 cookie|🎂 birthday|🍰 cake|🍫 chocolate|🍬 candy|🍿 popcorn|☕ coffee|🍵 tea|🥤 cup_with_straw|🧃 juice|🍺 beer|🍻 beers|🍷 wine|🥂 cheers'
    ),
  },
  {
    id: 'activities',
    label: 'Activities and travel',
    icon: '⚽',
    emojis: parse(
      '⚽ soccer|🏀 basketball|🏈 football|⚾ baseball|🎾 tennis|🏐 volleyball|🏏 cricket|🏸 badminton|🏓 ping_pong|🎯 dart|🎮 video_game|🎲 dice|♟️ chess|🧩 puzzle|🎨 art|🎬 clapper|🎤 microphone|🎧 headphones|🎵 music|🎸 guitar|🥁 drum|🏆 trophy|🥇 gold_medal|🎉 tada|🎊 confetti|🎈 balloon|🎁 gift|🚗 car|🚕 taxi|🚌 bus|🏍️ motorcycle|🚲 bike|🚆 train|✈️ airplane|🚀 rocket|🛸 ufo|⛵ boat|🏠 house|🏢 office|🏖️ beach|⛰️ mountain|🗺️ map|🌍 earth'
    ),
  },
  {
    id: 'objects',
    label: 'Objects',
    icon: '💡',
    emojis: parse(
      '⌚ watch|📱 phone|💻 laptop|⌨️ keyboard|🖥️ desktop|📷 camera|📺 tv|⏰ alarm_clock|⏳ hourglass|🔋 battery|🔌 plug|💡 bulb idea|🔦 flashlight|💸 money_with_wings|💰 moneybag|💳 credit_card|💎 gem|🔧 wrench|🔨 hammer|⚙️ gear|🧲 magnet|💊 pill|🔑 key|🔒 lock|🔓 unlock|🚪 door|🛏️ bed|📦 package|✉️ envelope|📩 incoming_envelope|📎 paperclip|📌 pushpin|📅 calendar|📝 memo|✏️ pencil|📚 books|🔖 bookmark|🔔 bell|🔕 no_bell|🔍 mag search'
    ),
  },
  {
    id: 'symbols',
    label: 'Hearts and symbols',
    icon: '❤️',
    emojis: parse(
      '❤️ heart|🧡 orange_heart|💛 yellow_heart|💚 green_heart|💙 blue_heart|💜 purple_heart|🖤 black_heart|🤍 white_heart|🤎 brown_heart|💔 broken_heart|💕 two_hearts|💖 sparkling_heart|💗 heartpulse|💘 cupid|💯 100|💢 anger|💥 boom|💫 dizzy|💦 sweat_drops|💨 dash|💬 speech_balloon|💭 thought_balloon|💤 zzz|✨ sparkles|✅ white_check_mark check|✔️ heavy_check_mark|❌ x cross|❓ question|❗ exclamation|⚠️ warning|🚫 no_entry_sign|➕ plus|➖ minus|♻️ recycle|🔴 red_circle|🟢 green_circle|🔵 blue_circle|🆗 ok_button|🆒 cool_button|🆕 new_button'
    ),
  },
];

const ALL_EMOJIS = EMOJI_CATEGORIES.flatMap((category) => category.emojis);

const BY_NAME = new Map(ALL_EMOJIS.flatMap(({ char, names }) => names.map((name) => [name, char])));

const CLOSED_PATTERN = /(^|[^a-z0-9:/]):([a-z0-9_+-]{1,32}):$/i;
const SPACED_PATTERN = /(^|[^a-z0-9:/]):([a-z0-9_+-]{2,32})(\s)$/i;
const QUERY_PATTERN = /(^|[^a-z0-9:/]):([a-z0-9_+-]{2,32})$/i;
const SEND_PATTERN = /(^|\s):([a-z0-9_+-]{2,32}):?(?=\s|$)/gi;

export const searchEmojis = (query, limit = 48) => {
  const term = query.trim().toLowerCase().replace(/:/g, '');
  if (!term) return [];

  return ALL_EMOJIS.map((emoji) => {
    const exact = emoji.names.find((name) => name === term);
    const prefix = emoji.names.find((name) => name.startsWith(term));
    const partial = emoji.names.find((name) => name.includes(term));
    const name = exact || prefix || partial;
    if (!name) return null;
    return { char: emoji.char, name, rank: exact ? 0 : prefix ? 1 : 2 };
  })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || a.name.length - b.name.length)
    .slice(0, limit);
};

export const convertTypedShortcode = (value, caret) => {
  const before = value.slice(0, caret);
  const match = before.match(CLOSED_PATTERN) || before.match(SPACED_PATTERN);
  if (!match) return null;

  const [whole, lead, name, trail = ''] = match;
  const char = BY_NAME.get(name.toLowerCase());
  if (!char) return null;

  const head = `${before.slice(0, before.length - whole.length)}${lead}${char}${trail}`;
  return { value: head + value.slice(caret), caret: head.length };
};

export const findShortcodeQuery = (value, caret) => {
  const match = value.slice(0, caret).match(QUERY_PATTERN);
  if (!match) return null;
  return { query: match[2].toLowerCase(), start: caret - match[2].length - 1, end: caret };
};

export const replaceShortcodes = (text) =>
  text.replace(SEND_PATTERN, (whole, lead, name) => {
    const char = BY_NAME.get(name.toLowerCase());
    return char ? `${lead}${char}` : whole;
  });
