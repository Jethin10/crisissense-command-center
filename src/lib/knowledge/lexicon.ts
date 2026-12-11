import type { Hazard, ResourceType } from "@/lib/domain/schema";

/**
 * Multilingual lexicon for the deterministic engine and the auditor.
 * Each pattern covers English, romanised Hindi, romanised Bengali and native scripts
 * (Latin parts are word-bounded; Bengali/Devanagari parts are substring matches).
 */
export interface LexiconRule<T extends string> {
  id: T;
  pattern: RegExp;
}

/** Ordered most specific first: the first hazard that matches wins. */
export const HAZARD_RULES: ReadonlyArray<LexiconRule<Hazard>> = [
  {
    id: "embankment_breach",
    pattern:
      /\b(?:embankment|levee|dyke|dike|bandh tut\w*|bundh|baandh tut\w*|bnadh bhe?nge\w*|badh bhenge\w*|bandh e fatol|crack in (?:the )?embankment)\b|বাঁধে ফাটল|বাঁধ ভেঙে|বাঁধ ভাঙ|बांध टूट/iu,
  },
  {
    id: "building_collapse",
    pattern:
      /\b(?:collaps\w*|caved in|rubble|debris|(?:building|house|roof|wall|ghar|makan|chhat|deewar|diwar) (?:fell|fallen|gir gay\w*|gir gai|gira)|(?:ghor|bari|deyal|chad) bhe?nge\w*)\b|ছাদ ভেঙে|বাড়ি ভেঙে|দেওয়াল ভেঙে|ঘর ভেঙে|घर गिर|छत गिर|दीवार गिर|मकान गिर/iu,
  },
  { id: "fire", pattern: /\b(?:fire|on fire|burning|smoke|aag lag\w*|aag|agun|aagun)\b|আগুন|आग/iu },
  {
    id: "electrical",
    pattern:
      /\b(?:live wire|electric(?:al)? (?:shock|wire|pole)|electrocut\w*|current (?:lag\w*|aa raha|ase)|transformer|bijli ka taar|taar gir\w*)\b|বিদ্যুতের তার|তার ছিঁড়ে|बिजली का तार|करंट/iu,
  },
  { id: "landslide", pattern: /\b(?:landslide|mudslide|bhooskhalan|bhumidhas|mati dhas\w*)\b|ভূমিধস|ধস নেমে|भूस्खलन/iu },
  {
    id: "cyclone",
    pattern:
      /\b(?:cyclone|cyclonic|storm|toofan|tufan|tufaan|toofaan|jhor|jhoro|gale|strong wind|tez hawa|tree (?:fell|fallen|uprooted))\b|ঘূর্ণিঝড়|ঝড়|तूफान|तूफ़ान|चक्रवात|आंधी/iu,
  },
  {
    id: "flood",
    pattern:
      /\b(?:flood\w*|water ?logg\w*|water (?:is )?(?:rising|entered|entering|everywhere|level)|inundat\w*|baadh|baarh|badh aa\w*|(?:pani|paani|jol|jal) (?:\p{L}+ )?(?:bhar\w*|badh\w*|ghus\w*|chadh\w*|dhuk\w*|ghar mein)|bonna|bonya|banya|jol (?:barche|bere\w*|dhuk\w*|uth\w*|bhor\w*|jome)|joler|knee deep|waist deep|chest deep|neck deep|water (?:in|inside) (?:our|my|the) (?:house|home|room)|\d+ ?(?:feet|ft|foot) (?:of )?water|water (?:is )?\d+ ?(?:feet|ft|foot))\b|বন্যা|জলমগ্ন|জল (?:বাড়ছে|ঢুকছে|ঢুকে|উঠছে|উঠে)|বানের|बाढ़|बाढ|पानी भर|पानी घुस|पानी बढ़/iu,
  },
  {
    id: "medical",
    pattern:
      /\b(?:heart attack|chest pain|labou?r pain|in labou?r|delivery pain|prasav|proshob|prosob|pregnan\w*|unconscious|snake ?bite|bitten by (?:a )?snake|saa?np|shaap|diarrh\w*|cholera|vomiting|high fever|bukhar|jwor|jor|behosh|oga?yan|asthma|breathing problem|saans|dialysis)\b|প্রসব|জ্বর|অজ্ঞান|সাপে কামড়|ডায়রিয়া|प्रसव|बुखार|बेहोश|सांप|दिल का दौरा/iu,
  },
];

export type LifeThreatId =
  | "trapped"
  | "on_roof"
  | "drowning"
  | "washed_away"
  | "unconscious"
  | "severe_bleeding"
  | "labour"
  | "cardiac"
  | "snakebite"
  | "rising_water"
  | "under_debris"
  | "missing_person"
  | "live_wire"
  | "oxygen";

export const LIFE_THREAT_RULES: ReadonlyArray<LexiconRule<LifeThreatId>> = [
  {
    id: "trapped",
    pattern:
      /\b(?:trapped|stuck|stranded|cut off|fa?n?s(?:e|a|ey|ay)? (?:hue|hu[ea]|hain|hai|gaye|gaya)|phan?s(?:e|a|ey|ay) (?:hue|hu[ea]|hain|hai|gaye|gaya)|phanse|phase hue|atke (?:ache|achi|achhe|achhi|gechi|poreche|porechi)|atka pore\w*|atkiye|atke)\b|আটকে|ফেঁসে|फंसे|फँसे|फंस गए/iu,
  },
  {
    id: "on_roof",
    pattern:
      /\b(?:on (?:the |our |a )?roofs?|rooftop|roof top|chhat (?:pe|par)|chhat ke upar|chhade|chade (?:uthe|achi|ache)|tin(?:er)? chale)\b|ছাদে|ছাদের উপর|छत पर/iu,
  },
  { id: "drowning", pattern: /\b(?:drown\w*|doob (?:rah\w*|gay\w*)|dub(?:che|e jacche|e gelo|e jabe)|doobne)\b|ডুবে|ডুবছে|डूब/iu },
  {
    id: "washed_away",
    pattern: /\b(?:washed away|swept away|carried away by|beh gay\w*|bah gay\w*|bhe?se gech\w*|bhese jacche)\b|ভেসে গেছে|ভেসে যাচ্ছে|बह गया|बह गए|बह गई/iu,
  },
  {
    id: "unconscious",
    pattern: /\b(?:unconscious|not breathing|no pulse|unresponsive|fainted|behosh|oga?yan hoye|saa?ns nahi|shwash nei)\b|অজ্ঞান|শ্বাস নিচ্ছে না|बेहोश|सांस नहीं/iu,
  },
  {
    id: "severe_bleeding",
    pattern:
      /\b(?:bleeding (?:heavily|badly|a lot)|heavy bleeding|lot of blood|bleeding|khoon (?:beh|nikal|bah)\w*|rokto (?:por\w*|jhor\w*|beroch\w*))\b|রক্ত পড়ছে|রক্ত ঝরছে|खून बह|खून निकल/iu,
  },
  { id: "labour", pattern: /\b(?:labou?r pain|in labou?r|delivery pain|water broke|prasav|proshob|prosob|prasab)\b|প্রসব|प्रसव/iu },
  { id: "cardiac", pattern: /\b(?:heart attack|chest pain|cardiac|seene mein dard|buke byatha|buke batha)\b|বুকে ব্যথা|दिल का दौरा|सीने में दर्द/iu },
  {
    id: "snakebite",
    pattern: /\b(?:snake ?bite|bitten by (?:a )?snake|saa?np ne kaat\w*|sha?ap(?:e)? kamr\w*|sap(?:e)? kamr\w*)\b|সাপে কামড়|সাপের কামড়|सांप ने काट|साँप ने काट/iu,
  },
  {
    id: "rising_water",
    pattern:
      /\b(?:water (?:is )?rising(?: fast)?|rising fast|(?:neck|chest) (?:deep|level|high)|water at (?:neck|chest)|(?:pani|paani) (?:tezi se )?badh (?:raha|rahi)|gale tak|jol (?:khub )?barche|gola obdhi|bu?k obdhi)\b|জল বাড়ছে|গলা পর্যন্ত|পানি বাড়ছে|पानी बढ़ रहा|गले तक/iu,
  },
  {
    id: "under_debris",
    pattern: /\b(?:under (?:the )?(?:debris|rubble)|buried|malbe (?:mein|me|ke neeche)|chapa pore\w*|nichhe chapa)\b|চাপা পড়ে|মলবার নিচে|मलबे में|दबे/iu,
  },
  { id: "missing_person", pattern: /\b(?:missing|laa?pa?ta|kho gay\w*|khuje pachchi na|nikhoj|hariye gech\w*)\b|নিখোঁজ|হারিয়ে গেছে|लापता/iu },
  {
    id: "live_wire",
    pattern: /\b(?:live wire|electrocut\w*|current (?:lag|leg)\w*|current (?:in|ache) (?:the )?(?:water|jole|joler))\b|তারে কারেন্ট|জলে কারেন্ট|करंट लग/iu,
  },
  {
    id: "oxygen",
    pattern: /\b(?:oxygen|o2|ventilator) (?:khatam|khotom|shesh|finish\w*|running out|run out|over|nahi|nei)\b|অক্সিজেন (?:শেষ|নেই)|ऑक्सीजन (?:खत्म|नहीं)/iu,
  },
];

/** Animals: "2 ta goru bhese geche" (cattle swept away) is a loss, not a person in the water. */
export const ANIMAL_PATTERN =
  /\b(?:goru|gai|gaay|cows?|cattle|buffalo(?:es)?|mosh|goats?|chagol|bakri|sheep|hens?|murgi|hans|ducks?|livestock|pets?|dogs?)\b|গরু|ছাগল|হাঁস|মুরগি|गाय|बकरी|भैंस/iu;

/** Explicit call for help - with a hazard it makes a report actionable. */
export const HELP_REQUEST_PATTERN = /\b(?:help|sos|bacha?o+|madad|sahajjo|sahajyo|sahayata|please send|pls send)\b|সাহায্য|বাঁচাও|मदद|बचाओ/iu;

export const VULNERABLE_PATTERN =
  /\b(?:child|children|kids?|baby|babies|infant|toddler|bachch?(?:e|a|i|on)|bacch?(?:e|a|on)|chhele ?meye|chele ?meye|bachcha|shishu|elderly|old (?:man|woman|people|lady|mother|father)|senior citizen|buzurg|budh[ae]|bridho|briddho|pregnant|garbh?vati|garbhoboti|gorbhoboti|disabled|wheelchair|bedridden|paralys\w*|viklang|pratibondhi|dialysis|patients?|rogi|marij|mariz)\b|শিশু|বাচ্চা|বৃদ্ধ|গর্ভবতী|প্রতিবন্ধী|बच्च|बुजुर्ग|गर्भवती|विकलांग/iu;

export const INJURY_PATTERN =
  /\b(?:injur\w*|hurt|wounded|wounds?|fractur\w*|broken (?:leg|arm|hand|bone|head)|broke (?:his|her|my|a) (?:leg|arm|hand)|bleeding|unconscious|not breathing|behosh|oga?yan|snake ?bite|sa?a?pe? kamr\w*|saa?np ne kaat\w*|blood|ghaa?yal|ghayel|zakhmi|chot (?:lagi|aayi|aai|lege\w*|peye\w*)|aahat|ahoto|ahot|rokto|khoon|burns?|burnt)\b|আহত|জখম|রক্ত|চোট|অজ্ঞান|সাপে কামড়|घायल|चोट|खून|जख्मी|बेहोश/iu;

export const NO_INJURY_PATTERN =
  /\b(?:no (?:one|body)?\s*(?:is |was )?(?:injured|hurt)|no injur\w*|nobody (?:is |was )?(?:injured|hurt)|without injur\w*|koi (?:bhi )?(?:ghaa?yal|zakhmi|ahat) nahi\w*|(?:keu|kono manush|kauke) (?:ahoto|ahot|aahat) (?:noy|nei|hoyni|hoy ni)|sab (?:log )?(?:safe|theek) hai\w*|sobai (?:safe|bhalo|thik) (?:ache|achhe|achi))\b|কেউ আহত (?:নয়|হয়নি|নেই)|কেউ আহত হয়নি|कोई घायल नहीं/iu;

export const RESOURCE_RULES: ReadonlyArray<LexiconRule<ResourceType>> = [
  { id: "rescue_boat", pattern: /\b(?:boats?|naav|naao|nauka|nouka|nowka|launch|speedboat|dinghy|ndrf)\b|নৌকা|नाव/iu },
  { id: "search_rescue", pattern: /\b(?:rescue|bacha?o+|bachaw|bachan|save us|save my|uddhar|udhar koro|search team|sdrf)\b|উদ্ধার|বাঁচাও|बचाओ|बचाव/iu },
  { id: "ambulance", pattern: /\b(?:ambulance|ambulence|amblance|hospital|haspatal|aspatal|hospitale|108)\b|অ্যাম্বুলেন্স|এম্বুলেন্স|হাসপাতাল|एम्बुलेंस|एंबुलेंस|अस्पताल/iu },
  {
    id: "medical_supplies",
    pattern:
      /\b(?:medicines?|medical (?:help|aid|supplies)|dawai|dawa|dava|osudh|oshudh|oushodh|first aid|insulin|ors|doctor|daktar|dactar)\b|ওষুধ|ডাক্তার|दवा|दवाई|डॉक्टर/iu,
  },
  {
    id: "food",
    pattern:
      /\b(?:food|khana|khaana|khabar|khaabar|rice|chawal|bhaat|ration|dry food|chira|muri|hungry|starving|bhook|bhukh|khide)\b|খাবার|খিদে|খাদ্য|खाना|भूख|राशन/iu,
  },
  {
    id: "drinking_water",
    pattern:
      /\b(?:drinking water|clean water|safe water|water bottles?|peene (?:ka|ko|layak) (?:pani|paani)|khabar jol|khaoar jol|panio jol|thirsty|pyaas|pyas|tesh?ta)\b|পানীয় জল|খাবার জল|তেষ্টা|पीने का पानी|प्यास/iu,
  },
  {
    id: "shelter",
    pattern:
      /\b(?:shelter|ashray|ashroy|tarpaulin|tirpal|tent|relief camp|homeless|roof (?:blown|gone|flew)|ghar (?:toot|tut) gay\w*|thakar jayga nei)\b|আশ্রয়|ত্রিপল|आश्रय|तिरपाल/iu,
  },
  {
    id: "evacuation",
    pattern: /\b(?:evacuat\w*|nikalo|nikaalo|nikalna|bahar nikal\w*|shift (?:us|karo|kar do)|soriye|sorie nin|saranor)\b|সরিয়ে|সরানো|निकालो|निकालें/iu,
  },
  {
    id: "power_restoration",
    pattern:
      /\b(?:no (?:electricity|power)|power cut|power (?:is )?out|blackout|bijli nahi\w*|bi?dd?y?ut nei|current nei|current nai|light nei)\b|বিদ্যুৎ নেই|কারেন্ট নেই|बिजली नहीं/iu,
  },
  { id: "fire_service", pattern: /\b(?:fire brigade|fire engine|fire service|damkal|dumkol)\b|দমকল|दमकल/iu },
  { id: "baby_supplies", pattern: /\b(?:baby food|milk|doodh|dudh|diapers?|formula)\b|দুধ|दूध/iu },
];

/** Resources implied by a life threat; the threat phrase itself is the verbatim evidence. */
export const THREAT_IMPLIED_RESOURCES: Readonly<Record<LifeThreatId, readonly ResourceType[]>> = {
  trapped: ["search_rescue"],
  on_roof: ["search_rescue", "rescue_boat"],
  drowning: ["search_rescue", "rescue_boat"],
  washed_away: ["search_rescue", "rescue_boat"],
  unconscious: ["ambulance"],
  severe_bleeding: ["ambulance"],
  labour: ["ambulance"],
  cardiac: ["ambulance"],
  snakebite: ["ambulance"],
  rising_water: ["evacuation"],
  under_debris: ["search_rescue"],
  missing_person: ["search_rescue"],
  live_wire: ["power_restoration"],
  oxygen: ["ambulance", "medical_supplies"],
};

/** Hazards that imply a specific resource, evidenced by the hazard phrase. */
export const HAZARD_IMPLIED_RESOURCES: Partial<Record<Hazard, readonly ResourceType[]>> = {
  fire: ["fire_service"],
  building_collapse: ["search_rescue"],
};

/** Romanised function words used for language detection. */
export const HINDI_ROMAN_WORDS = new Set([
  "hai",
  "hain",
  "hum",
  "humara",
  "humare",
  "mein",
  "paani",
  "pani",
  "log",
  "logon",
  "nahi",
  "nahin",
  "ghar",
  "raha",
  "rahe",
  "rahi",
  "karo",
  "kar",
  "ke",
  "ki",
  "ka",
  "se",
  "ko",
  "madad",
  "jaldi",
  "yahan",
  "gaya",
  "gaye",
  "hue",
  "aur",
  "bahut",
  "abhi",
  "chahiye",
  "bachao",
  "bhej",
  "bhejo",
  "kripya",
  "mera",
  "meri",
  "hamare",
  "par",
  "pe",
  "tak",
  "koi",
  "sab",
  "kuch",
  "phase",
  "fanse",
]);
export const BENGALI_ROMAN_WORDS = new Set([
  "ami",
  "amra",
  "amader",
  "amar",
  "achhe",
  "ache",
  "achi",
  "achhi",
  "korche",
  "hobe",
  "jol",
  "bari",
  "barite",
  "kichu",
  "nei",
  "ekhane",
  "taratari",
  "sahajjo",
  "sahajyo",
  "dorkar",
  "lagbe",
  "keu",
  "gelo",
  "geche",
  "theke",
  "kore",
  "jacche",
  "pathan",
  "pathao",
  "khub",
  "onek",
  "jon",
  "lok",
  "ar",
  "o",
  "er",
  "te",
  "e",
  "ki",
  "korun",
  "bachan",
  "bhai",
  "dada",
  "ghore",
  "rasta",
  "atke",
  "pore",
]);
export const ENGLISH_WORDS = new Set([
  "the",
  "is",
  "are",
  "we",
  "our",
  "please",
  "help",
  "need",
  "water",
  "people",
  "house",
  "in",
  "at",
  "and",
  "flood",
  "trapped",
  "near",
  "my",
  "there",
  "with",
  "urgent",
  "send",
  "family",
  "children",
  "rescue",
  "stuck",
  "rising",
  "food",
  "no",
  "from",
  "of",
  "on",
  "here",
]);
