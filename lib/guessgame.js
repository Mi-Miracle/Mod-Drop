// 🎮 «Вгадай гру»: відомі ігри зі Steam (назва для пошуку скрінів + як її пишуть у чаті).
// Скріни беруться зі Steam за назвою, тож ID знати не треба. Свої ігри стрімер додає в налаштуваннях.
const GAMES = [
  ['Counter-Strike 2', 'cs2|кс2|кс|cs|контра|counter strike'], ['Dota 2', 'дота|dota|дота 2'], ['Team Fortress 2', 'tf2|тф2'],
  ['Apex Legends', 'апекс|apex'], ['Grand Theft Auto V', 'gta 5|gta v|гта 5|гта|gta'], ['ELDEN RING', 'елден рінг|elden ring|елден'],
  ['The Witcher 3: Wild Hunt', 'відьмак 3|ведьмак 3|witcher 3|відьмак|witcher'], ['Cyberpunk 2077', 'кіберпанк|киберпанк|cyberpunk'],
  ["Baldur's Gate 3", 'bg3|балдурс гейт|балдур|baldurs gate'], ['Stardew Valley', 'стардью|stardew'], ['Terraria', 'террарія|террария|terraria'],
  ['Rust', 'раст|rust'], ['PUBG: BATTLEGROUNDS', 'pubg|пубг|пабг'], ['Red Dead Redemption 2', 'rdr2|рдр2|red dead|ред дед'],
  ['Hollow Knight', 'холоу найт|hollow knight'], ['Hades', 'хейдс|хадес|hades'], ['Slay the Spire', 'slay the spire|слей зе спаєр'],
  ['The Elder Scrolls V: Skyrim Special Edition', 'скайрім|скайрим|skyrim'], ['Fallout 4', 'фоллаут 4|fallout 4|фолаут'],
  ['Dead by Daylight', 'dbd|дбд|dead by daylight'], ['Deep Rock Galactic', 'drg|дип рок|deep rock'], ['Valheim', 'вальгейм|вальхейм|valheim'],
  ['Palworld', 'палворлд|palworld'], ['HELLDIVERS 2', 'хеллдайверс|helldivers'], ['God of War', 'god of war|год оф вар|гов'],
  ['Sekiro: Shadows Die Twice', 'секіро|секиро|sekiro'], ['DARK SOULS III', 'дарк соулс|dark souls|ds3'],
  ['Resident Evil 4', 're4|резидент 4|resident evil 4'], ['Lethal Company', 'летал компані|lethal company|летал'],
  ['Among Us', 'амонг ас|among us|амогус'], ["Don't Starve Together", 'dont starve|донт старв|dst'], ['Subnautica', 'сабнавтика|subnautica'],
  ['RimWorld', 'рімворлд|римворлд|rimworld'], ['Factorio', 'факторіо|факторио|factorio'], ['Cult of the Lamb', 'cult of the lamb|культ ягняти'],
  ['Vampire Survivors', 'вампір сурвайворс|vampire survivors'], ['Undertale', 'андертейл|undertale'], ['Celeste', 'селеста|celeste'],
  ['Cuphead', 'капхед|cuphead'], ['Portal 2', 'портал 2|portal 2|портал'], ['Half-Life 2', 'халф лайф 2|half life 2|hl2|халфа'],
  ['It Takes Two', 'it takes two|іт тейкс ту'], ['Hogwarts Legacy', 'хогвартс|hogwarts'], ['Sons Of The Forest', 'sons of the forest|санс оф зе форест'],
  ['The Forest', 'зе форест|the forest|форест'], ['S.T.A.L.K.E.R. 2: Heart of Chornobyl', 'сталкер 2|stalker 2|сталкер|stalker'],
  ['Metro Exodus', 'метро ексодус|metro exodus|метро'], ['Frostpunk', 'фростпанк|frostpunk'], ['This War of Mine', 'this war of mine|ця моя війна'],
  ['Phasmophobia', 'фазмофобія|фазмофобия|phasmophobia|фазма'], ['Raft', 'рафт|raft'], ['Grounded', 'граундед|grounded'],
  ['Hollow Knight: Silksong', 'silksong|сілксонг'], ['Minecraft Dungeons', 'minecraft dungeons|майнкрафт данжнс'], ['Sea of Thieves', 'sea of thieves|сі оф сівз'],
  ['Euro Truck Simulator 2', 'ets2|етс 2|euro truck|євро трак'], ['Garry\'s Mod', 'garrys mod|гаррі мод|гмод|gmod'], ['Left 4 Dead 2', 'l4d2|left 4 dead|лефт фор дед'],
  ['Borderlands 3', 'бордерлендс|borderlands'], ['Fall Guys', 'фол гайз|fall guys'], ['Rocket League', 'рокет ліга|rocket league'],
  ['Sid Meier’s Civilization VI', 'civilization 6|цива|civ 6|цивілізація'], ['Satisfactory', 'сатісфекторі|satisfactory'],
  ['No Man\'s Sky', 'no mans sky|ноу менс скай'], ['Outlast', 'аутласт|outlast'], ['Little Nightmares', 'little nightmares|маленькі жахіття'],
  ['Inside', 'інсайд|inside'], ['Limbo', 'лімбо|limbo'], ['Disco Elysium', 'disco elysium|диско елізіум'], ['Hotline Miami', 'hotline miami|хотлайн маямі'],
  ['Dying Light', 'даїнг лайт|dying light'], ['Far Cry 5', 'far cry 5|фар край'], ['Assassin\'s Creed Valhalla', 'вальгалла|assassins creed|асасин'],
  ['Mount & Blade II: Bannerlord', 'bannerlord|баннерлорд|маунт енд блейд'], ['Kingdom Come: Deliverance', 'kingdom come|кінгдом кам'],
  ['Path of Exile', 'poe|пое|path of exile'], ['Warframe', 'варфрейм|warframe'], ['Destiny 2', 'дестіні|destiny'], ['Black Myth: Wukong', 'вуконг|wukong|black myth'],
  ['Balatro', 'балатро|balatro'], ['Content Warning', 'content warning|контент ворнінг'], ['R.E.P.O.', 'repo|репо'], ['Peak', 'пік|peak'],
].map(([title, alias]) => ({ title, answers: [title, ...alias.split('|')] }));

// свої ігри: «Назва = варіант | варіант» по рядку
function parseOwn(text) {
  return String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 200).map(l => {
    const [t, rest = ''] = l.split('=');
    const title = t.trim().slice(0, 80);
    return title ? { title, answers: [title, ...rest.split('|').map(x => x.trim()).filter(Boolean).slice(0, 10)] } : null;
  }).filter(Boolean);
}
const ownText = list => list.map(g => g.title + (g.answers.length > 1 ? ' = ' + g.answers.slice(1).join(' | ') : '')).join('\n');

module.exports = { GAMES, parseOwn, ownText };
