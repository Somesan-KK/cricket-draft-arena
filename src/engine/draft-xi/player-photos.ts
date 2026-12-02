// ============================================================
// Centralized Player ID → Photograph Mapping (IDs 1–134)
// Authoritative directory: public/Players/
// ============================================================

export const PLAYER_PHOTO_BY_ID: Record<number, string | null> = {
  1: "/Players/1ViratKohli.jpg", // Virat Kohli
  2: "/Players/2RohitSharma.jpg", // Rohit Sharma
  3: "/Players/3MSDhoni.jpg", // MS Dhoni
  4: "/Players/4JaspritBumrah.jpg", // Jasprit Bumrah
  5: "/Players/5Jadeja.jpg", // Ravindra Jadeja
  6: "/Players/6KLRahul.jpg", // KL Rahul
  7: "/Players/7Hardik.jpg", // Hardik Pandya
  8: "/Players/8Pant.jpg", // Rishabh Pant
  9: "/Players/9Shami.jpg", // Mohammed Shami
  10: "/Players/10Chahal.jpg", // Yuzvendra Chahal
  11: "/Players/11Gill.jpg", // Shubman Gill
  12: "/Players/12Surya.jpg", // Suryakumar Yadav
  13: "/Players/13Steve.jpg", // Steve Smith
  14: "/Players/14Warner.jpg", // David Warner
  15: "/Players/15Cummins.jpg", // Pat Cummins
  16: "/Players/16Maxwell.jpg", // Glenn Maxwell
  17: "/Players/17Starc.jpg", // Mitchell Starc
  18: "/Players/18zampa.jpg", // Adam Zampa
  19: "/Players/19Head.jpg", // Travis Head
  20: "/Players/20Marnus.jpg", // Marnus Labuschagne
  21: "/Players/21root.jpg", // Joe Root
  22: "/Players/22Stokes.jpg", // Ben Stokes
  23: "/Players/23Buttler.jpg", // Jos Buttler
  24: "/Players/24Archer.jpg", // Jofra Archer
  25: "/Players/25JonnyBairstow.jpg", // Jonny Bairstow
  26: "/Players/26Moen.jpg", // Moeen Ali
  27: "/Players/27Babar.jpg", // Babar Azam
  28: "/Players/28Afridi.jpg", // Shaheen Afridi
  29: "/Players/29Shadab.jpg", // Shadab Khan
  30: "/Players/30Rizwan.jpg", // Mohammad Rizwan
  31: "/Players/31Kane.jpg", // Kane Williamson
  32: "/Players/32Boult.jpg", // Trent Boult
  33: "/Players/33Conway.jpg", // Devon Conway
  34: "/Players/34Southee.jpg", // Tim Southee
  35: "/Players/35QDK.jpg", // Quinton de Kock
  36: "/Players/36Rabada.jpg", // Kagiso Rabada
  37: "/Players/37Miller.jpg", // David Miller
  38: "/Players/38Markram.jpg", // Aiden Markram
  39: "/Players/39Gayle.jpg", // Chris Gayle
  40: "/Players/40Russell.jpg", // Andre Russell
  41: "/Players/41Pooran.jpg", // Nicholas Pooran
  42: "/Players/42Holder.jpg", // Jason Holder
  43: "/Players/43Hasaranga.jpg", // Wanindu Hasaranga
  44: "/Players/44Shakib.jpg", // Shakib Al Hasan
  45: "/Players/45Rashid.jpg", // Rashid Khan
  46: "/Players/46Sachin.jpg", // Sachin Tendulkar
  47: "/Players/47Ricky.jpg", // Ricky Ponting
  48: "/Players/48BrianLara.jpg", // Brian Lara
  49: "/Players/49ABdeVilliers.jpg", // AB de Villiers
  50: "/Players/50ShaneWarne.jpg", // Shane Warne
  51: "/Players/51WasimAkram.jpg", // Wasim Akram
  52: "/Players/52Kapildev.jpg", // Kapil Dev
  53: "/Players/53AdamGilchrist.jpg", // Adam Gilchrist
  54: "/Players/54LasithMalinga.jpg", // Lasith Malinga
  55: "/Players/55KieronPollard.jpg", // Kieron Pollard
  56: "/Players/56BhuvneshwarKumar.jpg", // Bhuvneshwar Kumar
  57: "/Players/57JoshInglis.jpg", // Josh Inglis
  58: "/Players/58ShreyasIyer.jpg", // Shreyas Iyer
  59: "/Players/59ShaneWatson.jpg", // Shane Watson
  60: "/Players/60SureshRaina.jpg", // Suresh Raina
  61: "/Players/61muttiahmuralitharan.jpg", // Muttiah Muralitharan
  62: "/Players/62Dwayne Bravo.jpg", // Dwayne Bravo
  63: "/Players/63MatthewHayden.jpg", // Matthew Hayden
  64: "/Players/64ImranTahir.jpg", // Imran Tahir
  65: "/Players/65MohammedSiraj.jpg", // Mohammed Siraj
  66: "/Players/66FafduPlessis.jpg", // Faf du Plessis
  67: "/Players/67SunilNarine.jpg", // Sunil Narine
  68: "/Players/68KrunalPandya.jpg", // Krunal Pandya
  69: "/Players/69RuturajGaikwad.jpg", // Ruturaj Gaikwad
  70: "/Players/70DaleSteyn.jpg", // Dale Steyn
  71: "/Players/71Cameron Green.jpg", // Cameron Green
  72: "/Players/72MatheeshaPathirana.jpg", // Matheesha Pathirana
  73: "/Players/73GautamGambhir.jpg", // Gautam Gambhir
  74: "/Players/74JamieOverton.jpg", // Jamie Overton
  75: "/Players/75JoshHazlewood.jpg", // Josh Hazlewood
  76: "/Players/76MitchellSantner.jpg", // Mitchell Santner
  77: "/Players/77RomarioShepherd.jpg", // Romario Shepherd
  78: "/Players/78YuvrajSingh.jpg", // Yuvraj Singh
  79: "/Players/79HeinrichKlaasen.jpg", // Heinrich Klaasen
  80: "/Players/80LungiNgidi.jpg", // Lungi Ngidi
  81: "/Players/81FinnAllen.jpg", // Finn Allen
  82: "/Players/82TilakVarma.jpg", // Tilak Varma
  83: "/Players/83TimDavid.jpg", // Tim David
  84: "/Players/84ShivamDube.jpg", // Shivam Dube
  85: "/Players/85DewaldBrevis.jpg", // Dewald Brevis
  86: "/Players/86WillJacks.jpg", // Will Jacks
  87: "/Players/87MarcusStoinis.jpg", // Marcus Stoinis
  88: "/Players/88GlennPhillips.jpg", // Glenn Phillips
  89: "/Players/89RavichandranAshwin.jpg", // Ravichandran Ashwin
  90: "/Players/90SamCurran.jpg", // Sam Curran
  91: "/Players/91RahulTripathi.jpg", // Rahul Tripathi
  92: "/Players/92VijayShankar.jpg", // Vijay Shankar
  93: "/Players/93DeepakHooda.jpg", // Deepak Hooda
  94: "/Players/94NathanLyon.jpg", // Nathan Lyon
  95: "/Players/95MattHenry.jpg", // Matt Henry
  96: "/Players/96YashasviJaiswal.jpg", // Yashasvi Jaiswal
  97: "/Players/97ArshdeepSingh.jpg", // Arshdeep Singh
  98: "/Players/98KuldeepYadav.jpg", // Kuldeep Yadav
  99: "/Players/99AxarPatel.jpg", // Axar Patel
  100: "/Players/100WashingtonSundar.jpg", // Washington Sundar
  101: "/Players/101NitishKumarReddy.jpg", // Nitish Kumar Reddy
  102: "/Players/102SanjuSamson.jpg", // Sanju Samson
  103: "/Players/103IshanKishan.jpg", // Ishan Kishan
  104: "/Players/104VarunChakravarthy.jpg", // Varun Chakravarthy
  105: "/Players/105HarshitRana.jpg", // Harshit Rana
  106: "/Players/106RaviBishnoi.jpg", // Ravi Bishnoi
  107: "/Players/107PrasidhKrishna.jpg", // Prasidh Krishna
  108: "/Players/108MitchellMarsh.jpg", // Mitchell Marsh
  109: "/Players/109NathanEllis.jpg", // Nathan Ellis
  110: "/Players/110SpencerJohnson.jpg", // Spencer Johnson
  111: "/Players/111HarryBrook.jpg", // Harry Brook
  112: "/Players/112PhilSalt.jpg", // Phil Salt
  113: "/Players/113LiamLivingstone.jpg", // Liam Livingstone
  114: "/Players/114AdilRashid.jpg", // Adil Rashid
  115: "/Players/115AbrarAhmed.jpg", // Abrar Ahmed
  116: "/Players/116MarcoJansen.jpg", // Marco Jansen
  117: "/Players/117TristanStubbs.jpg", // Tristan Stubbs
  118: "/Players/118rayanrickelton.jpg", // Ryan Rickelton
  119: "/Players/119geraldcoetzee.jpg", // Gerald Coetzee
  120: "/Players/120KeshavMaharaj.jpg", // Keshav Maharaj
  121: "/Players/121RachinRavindrajpg.jpg", // Rachin Ravindra
  122: "/Players/122LockieFerguson.jpg", // Lockie Ferguson
  123: "/Players/123darylmitchell.jpg", // Daryl Mitchell
  124: "/Players/124michael bracewell.jpg", // Michael Bracewell
  125: "/Players/125rahmanullahgurbaz.jpg", // Rahmanullah Gurbaz
  126: "/Players/126NoorAhmad.jpg", // Noor Ahmad
  127: "/Players/127fazalhaqFarooqi.jpg", // Fazalhaq Farooqi
  128: "/Players/128MohammadNabi.jpg", // Mohammad Nabi
  129: "/Players/129KusalMendis.jpg", // Kusal Mendis
  130: "/Players/130PathumNissanka.jpg", // Pathum Nissanka
  131: "/Players/131MaheeshTheekshana.jpg", // Maheesh Theekshana
  132: "/Players/132mustafizurrahman.jpg", // Mustafizur Rahman
  133: "/Players/133sikandarraza.jpg", // Sikandar Raza
  134: "/Players/134BlessingMuzarabani.jpg", // Blessing Muzarabani
};

/** Fallback lookup by exact player name for legacy persisted state without numeric id */
export const PLAYER_ID_BY_NAME: Record<string, number> = {
  "Virat Kohli": 1,
  "Rohit Sharma": 2,
  "MS Dhoni": 3,
  "Jasprit Bumrah": 4,
  "Ravindra Jadeja": 5,
  "KL Rahul": 6,
  "Hardik Pandya": 7,
  "Rishabh Pant": 8,
  "Mohammed Shami": 9,
  "Yuzvendra Chahal": 10,
  "Shubman Gill": 11,
  "Suryakumar Yadav": 12,
  "Steve Smith": 13,
  "David Warner": 14,
  "Pat Cummins": 15,
  "Glenn Maxwell": 16,
  "Mitchell Starc": 17,
  "Adam Zampa": 18,
  "Travis Head": 19,
  "Marnus Labuschagne": 20,
  "Joe Root": 21,
  "Ben Stokes": 22,
  "Jos Buttler": 23,
  "Jofra Archer": 24,
  "Jonny Bairstow": 25,
  "Moeen Ali": 26,
  "Babar Azam": 27,
  "Shaheen Afridi": 28,
  "Shadab Khan": 29,
  "Mohammad Rizwan": 30,
  "Kane Williamson": 31,
  "Trent Boult": 32,
  "Devon Conway": 33,
  "Tim Southee": 34,
  "Quinton de Kock": 35,
  "Kagiso Rabada": 36,
  "David Miller": 37,
  "Aiden Markram": 38,
  "Chris Gayle": 39,
  "Andre Russell": 40,
  "Nicholas Pooran": 41,
  "Jason Holder": 42,
  "Wanindu Hasaranga": 43,
  "Shakib Al Hasan": 44,
  "Rashid Khan": 45,
  "Sachin Tendulkar": 46,
  "Ricky Ponting": 47,
  "Brian Lara": 48,
  "AB de Villiers": 49,
  "Shane Warne": 50,
  "Wasim Akram": 51,
  "Kapil Dev": 52,
  "Adam Gilchrist": 53,
  "Lasith Malinga": 54,
  "Kieron Pollard": 55,
  "Bhuvneshwar Kumar": 56,
  "Josh Inglis": 57,
  "Shreyas Iyer": 58,
  "Shane Watson": 59,
  "Suresh Raina": 60,
  "Muttiah Muralitharan": 61,
  "Dwayne Bravo": 62,
  "Matthew Hayden": 63,
  "Imran Tahir": 64,
  "Mohammed Siraj": 65,
  "Faf du Plessis": 66,
  "Sunil Narine": 67,
  "Krunal Pandya": 68,
  "Ruturaj Gaikwad": 69,
  "Dale Steyn": 70,
  "Cameron Green": 71,
  "Matheesha Pathirana": 72,
  "Gautam Gambhir": 73,
  "Jamie Overton": 74,
  "Josh Hazlewood": 75,
  "Mitchell Santner": 76,
  "Romario Shepherd": 77,
  "Yuvraj Singh": 78,
  "Heinrich Klaasen": 79,
  "Lungi Ngidi": 80,
  "Finn Allen": 81,
  "Tilak Varma": 82,
  "Tim David": 83,
  "Shivam Dube": 84,
  "Dewald Brevis": 85,
  "Will Jacks": 86,
  "Marcus Stoinis": 87,
  "Glenn Phillips": 88,
  "Ravichandran Ashwin": 89,
  "Sam Curran": 90,
  "Rahul Tripathi": 91,
  "Vijay Shankar": 92,
  "Deepak Hooda": 93,
  "Nathan Lyon": 94,
  "Matt Henry": 95,
  "Yashasvi Jaiswal": 96,
  "Arshdeep Singh": 97,
  "Kuldeep Yadav": 98,
  "Axar Patel": 99,
  "Washington Sundar": 100,
  "Nitish Kumar Reddy": 101,
  "Sanju Samson": 102,
  "Ishan Kishan": 103,
  "Varun Chakravarthy": 104,
  "Harshit Rana": 105,
  "Ravi Bishnoi": 106,
  "Prasidh Krishna": 107,
  "Mitchell Marsh": 108,
  "Nathan Ellis": 109,
  "Spencer Johnson": 110,
  "Harry Brook": 111,
  "Phil Salt": 112,
  "Liam Livingstone": 113,
  "Adil Rashid": 114,
  "Abrar Ahmed": 115,
  "Marco Jansen": 116,
  "Tristan Stubbs": 117,
  "Ryan Rickelton": 118,
  "Gerald Coetzee": 119,
  "Keshav Maharaj": 120,
  "Rachin Ravindra": 121,
  "Lockie Ferguson": 122,
  "Daryl Mitchell": 123,
  "Michael Bracewell": 124,
  "Rahmanullah Gurbaz": 125,
  "Noor Ahmad": 126,
  "Fazalhaq Farooqi": 127,
  "Mohammad Nabi": 128,
  "Kusal Mendis": 129,
  "Pathum Nissanka": 130,
  "Maheesh Theekshana": 131,
  "Mustafizur Rahman": 132,
  "Sikandar Raza": 133,
  "Blessing Muzarabani": 134,
};

export interface PlayerPhotoInput {
  id?: number | string | undefined;
  playerId?: number | string | undefined;
  name?: string | undefined;
  image?: string | null | undefined;
  imageUrl?: string | null | undefined;
}

/**
 * Resolves the standardized 4:5 player photograph URL using the numeric player ID.
 * Returns null when no photograph exists so callers render the neutral placeholder.
 */
export function getPlayerPhotoUrl(player: PlayerPhotoInput): string | null {
  if (player.imageUrl) return player.imageUrl;
  if (player.image) return player.image;

  const rawId = player.playerId ?? player.id;
  let numericId: number | undefined;

  if (typeof rawId === "number" && Number.isFinite(rawId)) {
    numericId = rawId;
  } else if (typeof rawId === "string" && /^\d+$/.test(rawId.trim())) {
    numericId = parseInt(rawId.trim(), 10);
  } else if (player.name && player.name in PLAYER_ID_BY_NAME) {
    numericId = PLAYER_ID_BY_NAME[player.name];
  }

  if (numericId === undefined) return null;
  return PLAYER_PHOTO_BY_ID[numericId] ?? null;
}
