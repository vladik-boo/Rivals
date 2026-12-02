/* UI module: main menu, settings, pause, round end, HUD. DOM/CSS overlay, all icons inline SVG.
   Global: window.UI. See README section in src/ui/README.md for the API. */
(function(){
'use strict';
const $=(s,r)=>(r||root).querySelector(s), $$=(s,r)=>[...(r||root).querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const svg=(vb,inner,cls)=>`<svg viewBox="${vb}" ${cls?`class="${cls}"`:''} fill="currentColor">${inner}</svg>`;

/* ---- weapon silhouettes, viewBox 0 0 100 40 ---- */
const WICON={
 rifle:'<path d="M4 15h10l3-3h44v-2h6v2h20v3h9v3h-9v2H70l-3 3H50l-4 12h-8l3-12h-9l-4 7h-9l2-7H4l-2-4z"/><rect x="34" y="6" width="18" height="4" rx="1"/>',
 smg:'<path d="M14 13h50v-2h5v2h12v4H66l-2 3H50l-3 14h-8l2-14h-8l-3 6H18v-4h8l1-3H14z"/><rect x="31" y="8" width="14" height="4" rx="1"/><path d="M14 13h-8v8h6z"/>',
 shotgun:'<path d="M2 17l18-4h70v5h6v3H58l-2 2H40l-2 5H30l1-5h-9L6 26z"/><rect x="40" y="19" width="22" height="4" rx="2"/>',
 sniper:'<path d="M2 16l16-3h36v-1h44v3H54v3H44l-3 12h-7l2-12h-8l-8 7H6z"/><rect x="26" y="5" width="24" height="5" rx="2.5"/><rect x="34" y="9" width="3" height="4"/><rect x="40" y="9" width="3" height="4"/>',
 pistol:'<path d="M26 10h50v8H50l-2 3h-6l-3 13H27l4-13h-5z"/><rect x="74" y="10" width="4" height="3"/>',
 revolver:'<path d="M30 12h58v5H62v4l-6 2h-6l-4 11H34l5-12-9-2z"/><circle cx="54" cy="17" r="5"/><path d="M30 12l-2-3h6z"/>',
 blade:'<path d="M8 22l58-10 28 3-28 5-58 3z"/><rect x="2" y="19" width="10" height="8" rx="2"/><rect x="12" y="15" width="3" height="15" rx="1"/>',
};
const ICON={
 duel:svg('0 0 48 48','<circle cx="14" cy="14" r="6"/><path d="M4 40c0-8 4-14 10-14s10 6 10 14z"/><circle cx="34" cy="14" r="6" opacity=".55"/><path d="M24 40c0-8 4-14 10-14s10 6 10 14z" opacity=".55"/>'),
 teams:svg('0 0 48 48','<circle cx="24" cy="12" r="6"/><path d="M14 40c0-8 4-14 10-14s10 6 10 14z"/><circle cx="10" cy="18" r="5" opacity=".55"/><path d="M1 42c0-7 4-12 9-12s9 5 9 12z" opacity=".55"/><circle cx="38" cy="18" r="5" opacity=".55"/><path d="M29 42c0-7 4-12 9-12s9 5 9 12z" opacity=".55"/>'),
 ctf:svg('0 0 48 48','<path d="M10 4h4v40h-4z"/><path d="M14 6c8-4 14 4 24 0v18c-10 4-16-4-24 0z"/>'),
 heist:svg('0 0 48 48','<path d="M6 8h36v32H6zm4 4v24h28V12z"/><circle cx="24" cy="24" r="7"/><path d="M10 40h6v4h-6zm22 0h6v4h-6z"/>'),
 wipeout:svg('0 0 48 48','<circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="24" cy="24" r="5"/><path d="M22 0h4v12h-4zm0 36h4v12h-4zM0 22h12v4H0zm36 0h12v4H36z"/>'),
 showdown:svg('0 0 48 48','<circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="5 4"/><circle cx="24" cy="16" r="5"/><path d="M15 36c0-7 4-12 9-12s9 5 9 12z"/>'),
 ffa:svg('0 0 48 48','<path d="M24 2l5 14 14-5-8 13 11 9-15 1 2 14-9-11-9 11 2-14-15-1 11-9-8-13 14 5z"/>'),
 heart:svg('0 0 24 24','<path d="M12 21l-8.5-8.6A5.3 5.3 0 0112 5.7a5.3 5.3 0 018.5 6.7z"/>'),
 cross:svg('0 0 24 24','<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>'),
 skull:svg('0 0 24 24','<path d="M12 2a9 9 0 00-9 9c0 3 1.5 5 3 6v3h3v-2h2v2h2v-2h2v2h3v-3c1.5-1 3-3 3-6a9 9 0 00-9-9zM8 10a2 2 0 110 4 2 2 0 010-4zm8 0a2 2 0 110 4 2 2 0 010-4z"/>'),
 hit:'<svg viewBox="0 0 36 36" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M4 4l8 8M32 4l-8 8M4 32l8-8M32 32l-8-8"/></svg>',
 globe:svg('0 0 24 24','<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm6.9 6h-3a15 15 0 00-1.3-3.9A8 8 0 0118.9 8zM12 4c.8 1.1 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.9 1.9-4zM4.3 14a8 8 0 010-4h3.4a16 16 0 000 4zm.8 2h3a15 15 0 001.3 3.9A8 8 0 015.1 16zm3-8h-3a8 8 0 014.3-3.9A15 15 0 008.1 8zM12 20c-.8-1.1-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.9-1.9 4zm2.3-6H9.7a14 14 0 010-4h4.6a14 14 0 010 4zm.3 5.9a15 15 0 001.3-3.9h3a8 8 0 01-4.3 3.9zm1.7-5.9a16 16 0 000-4h3.4a8 8 0 010 4z"/>'),
 star:svg('0 0 24 24','<path d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z"/>'),
 play:svg('0 0 24 24','<path d="M7 4l13 8-13 8z"/>'),
 gear:svg('0 0 24 24','<path d="M10.3 2h3.4l.5 2.7 1.8.8 2.3-1.6 2.4 2.4-1.6 2.3.8 1.8 2.7.5v3.4l-2.7.5-.8 1.8 1.6 2.3-2.4 2.4-2.3-1.6-1.8.8-.5 2.7h-3.4l-.5-2.7-1.8-.8-2.3 1.6-2.4-2.4 1.6-2.3-.8-1.8L1.5 13.7v-3.4l2.7-.5.8-1.8-1.6-2.3 2.4-2.4 2.3 1.6 1.8-.8zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z"/>'),
};
WICON.rocket='<path d="M6 13h70l8-4h12v18H84l-8-4H52l-3 3h-4l-3 12h-8l3-12h-6l-2 4H18v-4H6z"/><rect x="30" y="6" width="16" height="5" rx="2"/>';
Object.assign(WICON,{ar:WICON.rifle,sg:WICON.shotgun,sr:WICON.sniper,rl:WICON.rocket,pi:WICON.pistol,kn:WICON.blade,rv:WICON.revolver,
 dm:'<path d="M2 17l14-3h40v-2h40v4H58v3H48l-3 12h-7l2-12h-8l-6 6H6z"/><rect x="28" y="7" width="18" height="4" rx="2"/><rect x="62" y="12" width="6" height="2"/>',
 lmg:'<path d="M4 15h12l3-3h46v-1h20v3h11v4H85v2H66l-2 3H52l-4 11h-8l3-11h-8l-4 6H20v-6H4z"/><rect x="40" y="18" width="14" height="12" rx="2"/><rect x="34" y="7" width="20" height="3" rx="1"/><path d="M78 20l-4 12h3l4-12z"/>',
 as:'<path d="M4 16l16-4h48v3h26v5H60l-2 2H46l-3 10h-8l2-10h-8l-6 6H8z"/><circle cx="40" cy="26" r="7"/><rect x="30" y="8" width="16" height="3" rx="1"/>',
 gl:'<path d="M8 14h18l4-3h40v-2h16v16H70v-2H52l-3 3h-6l-3 10h-8l3-10h-6l-4 4H12v-4H8z"/><circle cx="46" cy="18" r="9"/><rect x="54" y="6" width="8" height="4" rx="1"/>',
 mp:'<path d="M28 10h48v8H52l-2 3h-6l-4 16H30l5-16h-6z"/><rect x="34" y="22" width="7" height="14" rx="1"/><rect x="76" y="12" width="8" height="4"/>',
 ax:'<path d="M6 21l44-3 6-12h36l2 6-8 14H56l-6-4-44 3z"/><rect x="2" y="18" width="12" height="8" rx="2"/>',
 br:WICON.rifle+'<circle cx="66" cy="6" r="2.6"/><circle cx="74" cy="6" r="2.6"/><circle cx="82" cy="6" r="2.6"/>',
 mg:'<rect x="6" y="15" width="14" height="8" rx="2"/><rect x="20" y="11" width="30" height="17" rx="3"/><rect x="50" y="12" width="44" height="3"/><rect x="50" y="18.5" width="44" height="3"/><rect x="50" y="25" width="44" height="3"/><rect x="56" y="9" width="4" height="21"/><rect x="86" y="9" width="4" height="21"/><path d="M26 28h10l-3 10h-8z"/>',
 rg:'<path d="M4 17l14-3h30v-1h48v3H50v2h46v3H50v2H44l-3 11h-7l2-11h-8l-8 6H6z"/><rect x="56" y="8" width="4" height="17" rx="1"/><rect x="68" y="8" width="4" height="17" rx="1"/><rect x="80" y="8" width="4" height="17" rx="1"/>',
 sw:'<rect x="32" y="12" width="54" height="5" rx="1"/><rect x="32" y="19" width="54" height="5" rx="1"/><path d="M14 13h20v12l-6 3-4 9h-9l4-10-5-3z"/>',
 sh:'<path fill-rule="evenodd" d="M32 1h36a3 3 0 013 3v32a3 3 0 01-3 3H32a3 3 0 01-3-3V4a3 3 0 013-3zm3 6v5h30V7z"/><path d="M48 17h4v17h-4zM41 23h18v4H41z" fill="rgba(0,0,0,.35)"/>',
 hm:'<rect x="4" y="18" width="62" height="5" rx="2"/><rect x="64" y="5" width="18" height="31" rx="3"/><rect x="82" y="10" width="8" height="21" rx="2"/>',
 dg:'<path d="M32 22l38-6 24 4-24 4-38 1z"/><rect x="20" y="18" width="12" height="8" rx="2"/><rect x="30" y="14" width="3" height="16" rx="1"/><path d="M3 21h12M6 15h9M6 27h9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
 sp:'<rect x="2" y="19" width="76" height="3" rx="1.5"/><path d="M76 13l21 7.5-21 7.5 4-7.5z"/><rect x="71" y="16" width="5" height="9" rx="1"/>'});
ICON.coin=svg('0 0 24 24','<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="2"/><path d="M11 8h2v8h-2z" fill="rgba(0,0,0,.28)"/>','coin');
ICON.lock=svg('0 0 24 24','<path d="M7 10V7a5 5 0 0110 0v3h1.5c.8 0 1.5.7 1.5 1.5v9c0 .8-.7 1.5-1.5 1.5h-13C4.7 22 4 21.3 4 20.5v-9C4 10.7 4.7 10 5.5 10zm2.5 0h5V7a2.5 2.5 0 00-5 0z"/>');
ICON.shield=svg('0 0 24 24','<path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/>');
const wsvg=id=>svg('0 0 100 40',WICON[id]||WICON.rifle);

/* ---- default catalog (engine may override via setCatalog) ---- */
const DEF_SUB='arena shooter';
let CAT={
 title:'VERSUS', subtitle:'arena shooter',
 modes:[{id:'duel',name:'Duel',desc:'1 vs 1'},{id:'teams',name:'Teams',desc:'3 vs 3'},{id:'ffa',name:'Free for all',desc:'6 fighters'},{id:'ctf',name:'Capture the Flag',desc:'Steal the flag'},{id:'heist',name:'Vault Raid',desc:'Crack the vault'},{id:'wipeout',name:'Wipeout',desc:'Takedown race'},{id:'showdown',name:'Last Stand',desc:'One life, storm',ffa:1}],
 maps:[
  {id:'plaza',name:'Plaza',desc:'Open square, fountains for cover',bg:'linear-gradient(160deg,#f2a541 0%,#c4572d 55%,#3a1f2b 100%)'},
  {id:'docks',name:'Docks',desc:'Containers and tight lanes',bg:'linear-gradient(160deg,#9db7ff 0%,#5a4fcf 50%,#1d1838 100%)'},
  {id:'temple',name:'Temple',desc:'Pillars and an upper tier',bg:'linear-gradient(160deg,#7fe0c9 0%,#2f8f88 50%,#1b2740 100%)'},
  {id:'range',name:'Range',desc:'Long sightlines, hard cover',bg:'linear-gradient(160deg,#eaf4ff 0%,#8fb5d9 50%,#2a3c5a 100%)'},
  {id:'station',name:'Station',desc:'Train platforms and footbridges',bg:'linear-gradient(160deg,#f6d05a 0%,#4f7fc9 55%,#1c2340 100%)'},
  {id:'mesa',name:'Mesa',desc:'Huge desert canyon with a fort',bg:'linear-gradient(160deg,#ffe0a8 0%,#d9894a 50%,#6b3a22 100%)'},
  {id:'skyline',name:'Skyline',desc:'Rooftops and bridges at dusk',bg:'linear-gradient(160deg,#ff9a6b 0%,#7a4fb8 55%,#1d1838 100%)'},
  {id:'foundry',name:'Foundry',desc:'Steel works with catwalks',bg:'linear-gradient(160deg,#ffc27a 0%,#b5532e 50%,#2b2a30 100%)'},
 ],
 difficulties:[{id:'easy',name:'Easy'},{id:'normal',name:'Normal'},{id:'hard',name:'Hard'}],
 weapons:[
  {id:'ar',name:'Assault Rifle',slot:'primary',dmg:.55,rate:.7,range:.7},
  {id:'smg',name:'SMG',slot:'primary',dmg:.4,rate:.95,range:.45},
  {id:'sg',name:'Shotgun',slot:'primary',dmg:.95,rate:.25,range:.2},
  {id:'sr',name:'Sniper',slot:'primary',dmg:1,rate:.1,range:1},
  {id:'rl',name:'Rocket Launcher',slot:'primary',dmg:1,rate:.12,range:.6},
  {id:'pi',name:'Pistol',slot:'secondary',dmg:.35,rate:.6,range:.5},
  {id:'kn',name:'Knife',slot:'melee',dmg:.8,rate:.5,range:.05},
 ],
};
const SLOTS=[['primary','ui.primary'],['secondary','ui.secondary'],['melee','ui.melee']];

/* ---- strings (registered in I18N when present, English fallback otherwise) ---- */
const EN={'ui.gadgets':'Gadgets','ui.tab.shop':'Shop','ui.shop.weapons':'Weapons','ui.armor':'Armor','ui.buy':'Buy','ui.owned':'Owned','ui.equip':'Equip','ui.equipped':'Equipped','ui.locked':'Locked','ui.noarmor':'No armor',
'ui.shield':'+{n} shield','ui.coins':'Coins','ui.hs':'HEADSHOT','ui.hskill':'HEADSHOT KILL','ui.hscoin':'headshot!','ui.earned':'+{n} coins','ui.earnhint':'Kill +10 · headshot kill +25 · every 3 kills in a row +15 · win +60 (hard bots ×1.5, easy ×0.6)','ui.need':'{n} more','ui.bought':'Unlocked: {name}','ui.armorhint':'Shield soaks damage before health and refills every life.',
'arm.none':'No armor','arm.light':'Light vest','arm.combat':'Combat vest','arm.heavy':'Heavy plate',
'w.dm':'Marksman Rifle','w.lmg':'Machine Gun','w.as':'Auto Shotgun','w.gl':'Grenade Launcher','w.rv':'Revolver','w.mp':'Machine Pistol','w.ax':'Cleaver','w.br':'Burst Rifle','w.mg':'Minigun','w.rg':'Railgun','w.sw':'Sawed-off','w.sh':'Riot Shield','w.hm':'Sledgehammer','w.dg':'Dash Dagger','w.sp':'Spear',
'wt.br':'3-round bursts, accurate','wt.mg':'Spins up, 150 rounds, slows you','wt.rg':'Pierces enemies and shields','wt.sw':'Two barrels, point-blank','wt.sh':'Blocks bullets from the front · click to bash','wt.hm':'Sends enemies flying, breaks shields','wt.dg':'Click to dash forward and stab','wt.sp':'Longest melee reach',
'wt.ar':'Steady all-rounder','wt.smg':'Fast and close','wt.sg':'Huge burst up close','wt.sr':'One shot, long range','wt.rl':'Splash damage, rocket jumps','wt.pi':'Reliable sidearm','wt.kn':'Quick melee',
'wt.dm':'Precise, zooms 2×','wt.lmg':'70-round belt, slow reload','wt.as':'Full-auto buckshot','wt.gl':'Arcing grenades, boom on impact','wt.rv':'Heavy six-shooter','wt.mp':'Full-auto sidearm','wt.ax':'Slow, heavy, long reach','ui.subtitle':'arena shooter','ui.mode':'Mode','ui.map':'Map','ui.bots':'Bots','ui.botdiff':'Bot difficulty','ui.primary':'Primary','ui.secondary':'Secondary','ui.melee':'Melee & utility',
'ui.tab.play':'Play','ui.tab.loadout':'Loadout','ui.tab.settings':'Settings','ui.match':'Match','ui.go':'Play','ui.clickhint':'Click the screen to capture the mouse.',
'ui.dmg':'Damage','ui.rate':'Rate','ui.range':'Range','ui.ctrl':'Controls and audio','ui.sens':'Sensitivity','ui.fov':'Field of view','ui.vol':'Volume','ui.lang':'Language','ui.online':'Play online','ui.size':'Players','ui.blue':'Blue','ui.red':'Red','ui.fighters':'Fighters','ui.you':'You','ui.vs':'vs','ui.addhint':'Empty slots are filled with bots.',
'ui.k.move':'move','ui.k.sprint':'sprint','ui.k.jump':'jump','ui.k.slide':'slide','ui.k.reload':'reload','ui.k.weapons':'weapons','ui.k.gadgets':'gadgets (hold to aim)','ui.k.pause':'pause',
'ui.reloading':'Reloading','ui.round':'Round {n}','ui.firstto':'First to {n}','ui.paused':'Paused','ui.resume':'Resume','ui.quit':'Quit to menu',
'ui.victory':'Victory','ui.defeat':'Defeat','ui.draw':'Draw','ui.player':'Player','ui.kills':'Kills','ui.deaths':'Deaths','ui.again':'Play again','ui.next':'Next round','ui.menu':'Main menu',
'mode.duel':'Duel','mode.duel.d':'1 vs 1, first to 5 rounds','mode.teams':'Teams','mode.teams.d':'{a} vs {b}, first to 5 rounds','mode.ffa':'Free for all','mode.ffa.d':'{n} fighters, first to 20','mode.ctf':'Capture the Flag','mode.ctf.d':'{a} vs {b}, steal the flag, 3 captures win','mode.heist':'Vault Raid','mode.heist.d':'{a} vs {b}, crack the enemy vault','mode.wipeout':'Wipeout','mode.wipeout.d':'{a} vs {b}, team takedown race','mode.showdown':'Last Stand','mode.showdown.d':'{n} fighters, one life, shrinking storm',
'map.plaza':'Plaza','map.plaza.d':'Sunny square with a raised plaza','map.docks':'Docks','map.docks.d':'Shipping containers and lanes','map.temple':'Temple','map.temple.d':'Desert pyramid at sunset','map.range':'Range','map.range.d':'Clean training blocks','map.station':'Station','map.station.d':'Train platforms and footbridges','map.mesa':'Mesa','map.mesa.d':'Huge desert canyon with a fort','map.skyline':'Skyline','map.skyline.d':'Rooftops and bridges at dusk','map.foundry':'Foundry','map.foundry.d':'Steel works with catwalks',
'diff.easy':'Easy','diff.normal':'Normal','diff.hard':'Hard',
'w.ar':'Assault Rifle','w.smg':'SMG','w.sg':'Shotgun','w.sr':'Sniper Rifle','w.rl':'Rocket Launcher','w.pi':'Pistol','w.kn':'Knife'};
const RU={'ui.gadgets':'Гаджеты','ui.tab.shop':'Магазин','ui.shop.weapons':'Оружие','ui.armor':'Броня','ui.buy':'Купить','ui.owned':'Куплено','ui.equip':'Взять','ui.equipped':'Выбрано','ui.locked':'Закрыто','ui.noarmor':'Без брони',
'ui.shield':'+{n} щита','ui.coins':'Монеты','ui.hs':'В ГОЛОВУ','ui.hskill':'УБИЙСТВО В ГОЛОВУ','ui.hscoin':'в голову!','ui.earned':'+{n} монет','ui.earnhint':'Убийство +10 · в голову +25 · каждые 3 убийства подряд +15 · победа +60 (сложные боты ×1.5, лёгкие ×0.6)','ui.need':'ещё {n}','ui.bought':'Открыто: {name}','ui.armorhint':'Щит принимает урон раньше здоровья и восстанавливается каждую жизнь.',
'arm.none':'Без брони','arm.light':'Лёгкий жилет','arm.combat':'Боевой жилет','arm.heavy':'Тяжёлая броня',
'w.dm':'Марксманская винтовка','w.lmg':'Пулемёт','w.as':'Автодробовик','w.gl':'Гранатомёт','w.rv':'Револьвер','w.mp':'Автопистолет','w.ax':'Тесак','w.br':'Винтовка с отсечкой','w.mg':'Миниган','w.rg':'Рельсотрон','w.sw':'Обрез','w.sh':'Щит','w.hm':'Кувалда','w.dg':'Кинжал-рывок','w.sp':'Копьё',
'wt.br':'Очереди по 3, точная','wt.mg':'Раскручивается, 150 патронов, замедляет','wt.rg':'Пробивает врагов и щиты','wt.sw':'Два ствола, в упор','wt.sh':'Блокирует пули спереди · клик — удар щитом','wt.hm':'Отбрасывает врагов, пробивает щит','wt.dg':'Клик — рывок вперёд и удар','wt.sp':'Самый длинный удар',
'wt.ar':'Надёжная универсальная','wt.smg':'Быстрый, вблизи','wt.sg':'Огромный урон вблизи','wt.sr':'Один выстрел, далеко','wt.rl':'Урон по площади, ракетные прыжки','wt.pi':'Надёжный пистолет','wt.kn':'Быстрый удар',
'wt.dm':'Точная, прицел 2×','wt.lmg':'Лента на 70, долгая перезарядка','wt.as':'Автоматическая картечь','wt.gl':'Гранаты по дуге, взрыв при ударе','wt.rv':'Тяжёлый шестизарядный','wt.mp':'Автоматический пистолет','wt.ax':'Медленный, тяжёлый, длинный','ui.subtitle':'аренный шутер','ui.mode':'Режим','ui.map':'Карта','ui.bots':'Боты','ui.botdiff':'Сложность ботов','ui.primary':'Основное','ui.secondary':'Вторичное','ui.melee':'Ближний бой и снаряжение',
'ui.tab.play':'Игра','ui.tab.loadout':'Арсенал','ui.tab.settings':'Настройки','ui.match':'Матч','ui.go':'В бой','ui.clickhint':'Кликните по экрану, чтобы захватить мышь.',
'ui.dmg':'Урон','ui.rate':'Темп','ui.range':'Дальн.','ui.ctrl':'Управление и звук','ui.sens':'Чувствительность','ui.fov':'Поле зрения','ui.vol':'Громкость','ui.lang':'Язык','ui.online':'Играть по сети','ui.size':'Игроки','ui.blue':'Синие','ui.red':'Красные','ui.fighters':'Бойцы','ui.you':'Вы','ui.vs':'против','ui.addhint':'Свободные места занимают боты.',
'ui.k.move':'бег','ui.k.sprint':'спринт','ui.k.jump':'прыжок','ui.k.slide':'подкат','ui.k.reload':'перезарядка','ui.k.weapons':'оружие','ui.k.gadgets':'гаджеты (зажмите, чтобы целиться)','ui.k.pause':'пауза',
'ui.reloading':'Перезарядка','ui.round':'Раунд {n}','ui.firstto':'До {n} убийств','ui.paused':'Пауза','ui.resume':'Продолжить','ui.quit':'Выйти в меню',
'ui.victory':'Победа','ui.defeat':'Поражение','ui.draw':'Ничья','ui.player':'Игрок','ui.kills':'Убийства','ui.deaths':'Смерти','ui.again':'Ещё матч','ui.next':'Следующий раунд','ui.menu':'Главное меню',
'mode.duel':'Дуэль','mode.duel.d':'1 на 1, до 5 раундов','mode.teams':'Команды','mode.teams.d':'{a} на {b}, до 5 раундов','mode.ffa':'Все против всех','mode.ffa.d':'{n} бойцов, до 20 убийств','mode.ctf':'Захват флага','mode.ctf.d':'{a} на {b}, укради флаг, 3 захвата','mode.heist':'Налёт на сейф','mode.heist.d':'{a} на {b}, взломай вражеский сейф','mode.wipeout':'Зачистка','mode.wipeout.d':'{a} на {b}, гонка устранений','mode.showdown':'Последний герой','mode.showdown.d':'{n} бойцов, одна жизнь, буря',
'map.plaza':'Площадь','map.plaza.d':'Солнечная площадь с возвышением','map.docks':'Доки','map.docks.d':'Контейнеры и узкие проходы','map.temple':'Храм','map.temple.d':'Пирамида в пустыне на закате','map.range':'Полигон','map.range.d':'Чистые тренировочные блоки','map.station':'Вокзал','map.station.d':'Платформы, поезда и мостики','map.mesa':'Меса','map.mesa.d':'Огромный каньон с крепостью','map.skyline':'Крыши','map.skyline.d':'Крыши и мосты на закате','map.foundry':'Литейный цех','map.foundry.d':'Сталелитейный цех с мостками',
'diff.easy':'Лёгкие','diff.normal':'Средние','diff.hard':'Сложные',
'w.ar':'Штурмовая винтовка','w.smg':'Пистолет-пулемёт','w.sg':'Дробовик','w.sr':'Снайперская винтовка','w.rl':'Ракетомёт','w.pi':'Пистолет','w.kn':'Нож'};
const I=window.I18N;if(I)I.add({en:EN,ru:RU});
const T=(k,v)=>I?I.t(k,v):(EN[k]||k).replace(/\{(\w+)\}/g,(m,x)=>v&&v[x]!=null?v[x]:m);
/* catalog names: translated by id when a key exists, else the name the engine passed */
const kindKey={modes:'mode',maps:'map',difficulties:'diff',weapons:'w'};
const tn=(kind,x)=>{const k=kindKey[kind]+'.'+x.id;return I&&I.has(k)||!I&&EN[k]?T(k):x.name};
const td=(kind,x)=>{const k=kindKey[kind]+'.'+x.id+'.d';return I&&I.has(k)||!I&&EN[k]?T(k,{a:cfg.teams.a,b:cfg.teams.b,n:cfg.players}):(x.desc||'')};
const TMAX=6,PMIN=2,PMAX=12,clamp=(v,a,b)=>Math.max(a,Math.min(b,v|0));

/* ---- persistent state ---- */
const store={get(k,d){try{const v=localStorage.getItem('ui.'+k);return v?Object.assign({},d,JSON.parse(v)):d}catch(e){return d}},set(k,v){try{localStorage.setItem('ui.'+k,JSON.stringify(v))}catch(e){}}};
let settings=store.get('settings',{sensitivity:1,fov:90,volume:70});
let cfg=store.get('match',{mode:'teams',map:'plaza',difficulty:'normal',loadout:{primary:'ar',secondary:'pi',melee:'kn'},teams:{a:3,b:3},players:8});
let tab='play', screen='none', lastStart=null;
const ls={};
const emit=(e,d)=>(ls[e]||[]).forEach(f=>{try{f(d)}catch(err){console.error(err)}});

let root;
function fixCfg(){
 if(!CAT.modes.some(m=>m.id===cfg.mode))cfg.mode=CAT.modes[0].id;
 if(!CAT.maps.some(m=>m.id===cfg.map))cfg.map=CAT.maps[0].id;
 if(!CAT.difficulties.some(m=>m.id===cfg.difficulty))cfg.difficulty=CAT.difficulties[1]?CAT.difficulties[1].id:CAT.difficulties[0].id;
 cfg.loadout=Object.assign({},cfg.loadout);
 cfg.teams={a:clamp(cfg.teams&&cfg.teams.a||3,1,TMAX),b:clamp(cfg.teams&&cfg.teams.b||3,1,TMAX)};cfg.players=clamp(cfg.players||8,PMIN,PMAX);
 for(const[s]of SLOTS){const ws=CAT.weapons.filter(w=>w.slot===s),ok=ws.filter(w=>owns(w.id));if(ws.length&&!ok.some(w=>w.id===cfg.loadout[s]))cfg.loadout[s]=(ok[0]||ws[0]).id}
}
const nm=(kind,id)=>{const x=CAT[kind].find(x=>x.id===id);return x?tn(kind,x):id};

/* ---- settings block (shared by menu tab and pause) ---- */
const OPTS=[['sensitivity','ui.sens',.1,5,.05,v=>v.toFixed(2)],['fov','ui.fov',60,110,1,v=>v+'°'],['volume','ui.vol',0,100,1,v=>v+'%']];
const setHTML=()=>`<div class="set">${langHTML()}${OPTS.map(([k,l,a,b,s,f])=>`<div class="opt"><label for="ui-${k}">${T(l)}</label><input id="ui-${k}" type="range" min="${a}" max="${b}" step="${s}" value="${settings[k]}" data-set="${k}"><output data-out="${k}">${f(settings[k])}</output></div>`).join('')}</div>`;
const langHTML=()=>I?`<div class="opt lang"><label>${T('ui.lang')}</label><div class="seg">${I.langs.map(l=>`<button class="${l.id===I.lang?'on':''}" data-lang="${l.id}">${l.name}</button>`).join('')}</div><output></output></div>`:'';
function paintRange(el){const p=(el.value-el.min)/(el.max-el.min)*100;el.style.setProperty('--p',p+'%')}

/* ---- menu ---- */
function menuHTML(){
 const sum=[[T('ui.mode'),nm('modes',cfg.mode)+' · '+sizeTxt()],[T('ui.map'),nm('maps',cfg.map)],[T('ui.bots'),nm('difficulties',cfg.difficulty)],...SLOTS.map(([s,l])=>[T(l),nm('weapons',cfg.loadout[s])]),...(EC()?[[T('ui.armor'),T('arm.'+EC().armorId)]]:[])];
 const play=`<div class="col">
  <div class="sec"><h3>${T('ui.mode')}</h3><div class="row">${CAT.modes.map(m=>`<button class="card mode${m.id===cfg.mode?' on':''}" data-mode="${m.id}">${ICON[m.id]||ICON.ffa}<div><b>${esc(tn('modes',m))}</b><span>${esc(td('modes',m))}</span></div></button>`).join('')}</div></div>
  ${sizeHTML()}
  <div class="sec"><h3>${T('ui.map')}</h3><div class="row">${CAT.maps.map(m=>`<button class="card map${m.id===cfg.map?' on':''}" data-map="${m.id}"><i style="background:${m.bg||'#333'}">${mapArt(m.id)}</i><div><b>${esc(tn('maps',m))}</b><span>${esc(td('maps',m))}</span></div></button>`).join('')}</div></div>
  <div class="sec"><h3>${T('ui.botdiff')}</h3><div class="seg">${CAT.difficulties.map(d=>`<button class="${d.id===cfg.difficulty?'on':''}" data-diff="${d.id}">${esc(tn('difficulties',d))}</button>`).join('')}</div></div>
 </div>`;
 const loadout=`<div class="col">${SLOTS.map(([s,l])=>{const ws=CAT.weapons.filter(w=>w.slot===s).sort(byLock);return ws.length?`<div class="sec"><h3>${T(l)}</h3><div class="row">${ws.map(w=>`<button class="card wpn${cfg.loadout[s]===w.id?' on':''}${owns(w.id)?'':' lock'}" data-wpn="${w.id}" data-slot="${s}">${wsvg(w.icon||w.id)}${owns(w.id)?'':`<em class="lk">${ICON.lock}${ICON.coin}${EC().price(w.id)}</em>`}<div style="flex:1"><b>${esc(tn('weapons',w))}</b><div class="stats">${[[T('ui.dmg'),w.dmg],[T('ui.rate'),w.rate],[T('ui.range'),w.range]].map(([a,v])=>v==null?'':`${a}<div class="bar"><i style="width:${v*100}%"></i></div>`).join('')}</div></div></button>`).join('')}</div></div>`:''}).join('')}</div>`;
 const sets=`<div class="col"><div class="sec"><h3>${T('ui.ctrl')}</h3>${setHTML()}</div><div class="hint"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ${T('ui.k.move')} · <kbd>Shift</kbd> ${T('ui.k.sprint')} · <kbd>Space</kbd> ${T('ui.k.jump')} · <kbd>C</kbd> ${T('ui.k.slide')} · <kbd>R</kbd> ${T('ui.k.reload')} · <kbd>1</kbd>–<kbd>3</kbd> ${T('ui.k.weapons')} · <kbd>4</kbd>–<kbd>9</kbd> <kbd>G</kbd> ${T('ui.k.gadgets')} · <kbd>Esc</kbd> ${T('ui.k.pause')}</div></div>`;
 return `<div class="top"><div class="logo">${esc(CAT.title)}<small>${esc(I&&CAT.subtitle===DEF_SUB?T('ui.subtitle'):CAT.subtitle)}</small></div>
 <nav class="tabs">${tabList().map(t=>`<button class="tab${t===tab?' on':''}" data-tab="${t}">${extTab(t)?extTab(t).label():T('ui.tab.'+t)}</button>`).join('')}</nav>${EXT().map(x=>x.top?x.top():'').join('')}${I?`${coinPill()}<div class="seg lsw">${I.langs.map(l=>`<button class="${l.id===I.lang?'on':''}" data-lang="${l.id}">${l.short}</button>`).join('')}</div>`:''}</div>
 <div class="body">${extTab(tab)?extTab(tab).html():tab==='play'?play:tab==='loadout'?loadout:tab==='shop'?shopHTML():sets}
 <aside class="side"><h3 style="font-size:12px;color:var(--mut);letter-spacing:.18em">${T('ui.match')}</h3>${sum.map(([a,b])=>`<div class="sum"><span>${a}</span><em>${esc(b)}</em></div>`).join('')}
 <button class="play" data-act="start">${T('ui.go')}</button><button class="btn online" data-act="online">${ICON.globe}${T('ui.online')}</button><div class="hint">${T('ui.clickhint')}</div></aside></div>`;
}
/* ---- extensions: other modules add tabs / top-bar buttons via window.UIEXT=[{tab,label(),html(),top(),click(btn,ev),after(menuEl)}] ---- */
const EXT=()=>window.UIEXT||[];
const extTab=t=>EXT().find(x=>x.tab===t);
const tabList=()=>{const b=EC()?['play','loadout','shop']:['play','loadout'];for(const x of EXT())if(x.tab)b.push(x.tab);b.push('settings');return b};
/* ---- shop (coins from window.ECON, src/econ) ---- */
const EC=()=>window.ECON||null;
const owns=id=>!EC()||EC().owns(id);
const byLock=(a,b)=>(owns(b.id)-owns(a.id))||((EC()?EC().price(a.id)-EC().price(b.id):0));
const coinPill=()=>EC()?`<div class="coins" title="${T('ui.coins')}">${ICON.coin}<b>${EC().coins}</b></div>`:'';
let shopFocus=null,justBought=null;
const priceBtn=id=>{const E=EC(),p=E.price(id),poor=E.coins<p;return `<button class="btn buy${poor?' poor':''}" data-buy="${id}" ${poor?'disabled':''}>${ICON.coin}${p}${poor?`<small>${T('ui.need',{n:p-E.coins})}</small>`:''}</button>`};
function shopHTML(){
 const E=EC();if(!E)return '<div class="col"></div>';
 const stat=w=>`<div class="stats">${[[T('ui.dmg'),w.dmg],[T('ui.rate'),w.rate],[T('ui.range'),w.range]].map(([a,v])=>v==null?'':`${a}<div class="bar"><i style="width:${v*100}%"></i></div>`).join('')}</div>`;
 const wcard=w=>{const own=E.owns(w.id),eq=cfg.loadout[w.slot]===w.id;
  return `<div class="card shopi${own?' own':''}${eq?' on':''}${shopFocus===w.id?' focus':''}${justBought===w.id?' just':''}" data-item="${w.id}">${wsvg(w.icon||w.id)}<div class="info"><b>${esc(tn('weapons',w))}</b><span>${esc(I&&I.has('wt.'+w.id)?T('wt.'+w.id):(w.type||''))}</span>${stat(w)}</div>
  <div class="act">${own?(eq?`<button class="btn eq" disabled>${T('ui.equipped')}</button>`:`<button class="btn" data-equip="${w.id}" data-slot="${w.slot}">${T('ui.equip')}</button>`):priceBtn(w.id)}</div></div>`};
 const acard=a=>{const own=E.owns(a.id),eq=E.armorId===a.id;
  return `<div class="card shopi arm${own?' own':''}${eq?' on':''}${justBought===a.id?' just':''}" data-item="${a.id}"><i class="shi" style="--lv:${a.shield/60}">${ICON.shield}</i><div class="info"><b>${T('arm.'+a.id)}</b><span>${a.shield?T('ui.shield',{n:a.shield}):'—'}</span></div>
  <div class="act">${own?(eq?`<button class="btn eq" disabled>${T('ui.equipped')}</button>`:`<button class="btn" data-armor="${a.id}">${T('ui.equip')}</button>`):priceBtn(a.id)}</div></div>`};
 const ws=[...CAT.weapons].sort((a,b)=>(E.owns(a.id)-E.owns(b.id))||(E.price(a.id)-E.price(b.id)));
 return `<div class="col shop"><div class="wallet">${ICON.coin}<b>${E.coins}</b><span>${T('ui.earnhint')}</span></div>
 <div class="sec"><h3>${T('ui.shop.weapons')}</h3><div class="row">${ws.map(wcard).join('')}</div></div>
 ${gadgetsHTML(E)}
 <div class="sec"><h3>${T('ui.armor')}</h3><div class="hint" style="margin:-4px 0 8px">${T('ui.armorhint')}</div><div class="row">${E.ARMOR.map(acard).join('')}</div></div></div>`;
}
/* gadgets come from window.GADGETS.list [{id,name,price,charges,icon}] (gadgets thread); shown only when present */
function gadgetsHTML(E){const G=window.GADGETS;if(!G||!Array.isArray(G.list)||!G.list.length)return '';
 const gn=g=>I&&I.has('g.'+g.id)?T('g.'+g.id):(g.name||g.id);
 return `<div class="sec"><h3>${T('ui.gadgets')}</h3><div class="row">${G.list.map(g=>{const own=E.owns(g.id);return `<div class="card shopi gad${own?' own':''}${justBought===g.id?' just':''}" data-item="${esc(g.id)}"><i class="shi">${g.icon&&/^<svg/.test(g.icon)?g.icon:ICON.star}</i><div class="info"><b>${esc(gn(g))}</b><span>${g.charges?'×'+(g.charges|0):''}</span></div>
 <div class="act">${own?`<button class="btn eq" disabled>${T('ui.owned')}</button>`:priceBtn(g.id)}</div></div>`}).join('')}</div></div>`}
const isFfa=m=>m==='ffa'||m==='showdown'||!!(CAT.modes.find(x=>x.id===m)||{}).ffa;
const sizeTxt=()=>isFfa(cfg.mode)?String(cfg.players):cfg.mode==='duel'?'1 '+T('ui.vs')+' 1':cfg.teams.a+' '+T('ui.vs')+' '+cfg.teams.b;
const slots=(n,team,me)=>`<div class="slots">${Array.from({length:n},(_,i)=>`<i class="${team}${me&&!i?' me':''}" title="${me&&!i?T('ui.you'):'Bot'}">${me&&!i?ICON.star:''}</i>`).join('')}</div>`;
const pm=(k,v,lo,hi)=>`<div class="pm"><button data-sz="${k}-" aria-label="−" ${v<=lo?'disabled':''}>−</button><b>${v}</b><button data-sz="${k}+" aria-label="+" ${v>=hi?'disabled':''}>+</button></div>`;
function sizeHTML(){
 const duel=cfg.mode==='duel',a=duel?1:cfg.teams.a,b=duel?1:cfg.teams.b;
 const body=isFfa(cfg.mode)
  ?`<div class="team xf"><span>${T('ui.fighters')}</span>${pm('p',cfg.players,PMIN,PMAX)}${slots(cfg.players,'sf',1)}</div>`
  :`<div class="team xa"><span>${T('ui.blue')}</span>${pm('a',a,1,TMAX)}${slots(a,'sa',1)}</div><i class="vs">VS</i><div class="team xb"><span>${T('ui.red')}</span>${pm('b',b,1,TMAX)}${slots(b,'sb',0)}</div>`;
 return `<div class="sec"><h3>${T('ui.size')}</h3><div class="size">${body}</div><div class="hint" style="margin-top:6px">${T('ui.addhint')}</div></div>`;
}
/* small skyline silhouettes so map cards differ beyond colour */
function mapArt(id){
 let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;
 let x=0,d='M0 92';while(x<300){h=(h*1103515245+12345)>>>0;const w=14+h%34,y=40+(h>>>8)%40;d+=`V${y}H${x+w}`;x+=w}
 return `<svg viewBox="0 0 300 92" preserveAspectRatio="none" style="width:100%;height:100%"><path d="${d}V92z" fill="rgba(10,10,25,.45)"/></svg>`;
}
function renderMenu(){const m=$('.menu');if(!tabList().includes(tab))tab='play';m.innerHTML=menuHTML();for(const x of EXT())if(x.after)try{x.after(m,tab)}catch(e){console.error(e)}$$('input[type=range]',m).forEach(paintRange);if(tab==='shop'&&shopFocus){const f=$('.shopi.focus',m);if(f&&f.scrollIntoView)f.scrollIntoView({block:'center'});shopFocus=null}justBought=null}

/* ---- HUD ---- */
const hudHTML=`<div class="vig"></div><div class="dmg"></div>
<div class="xh"><i></i><i></i><i></i><i></i><b></b></div><div class="hm">${ICON.hit}</div><div class="hsx"></div><div class="rl"></div>
<div class="sc"><div class="a">0</div><div class="mid"><div class="t">0:00</div><div class="lb"></div></div><div class="b">0</div></div>
<div class="kf"></div><div class="toast"></div>
<div class="hp">${ICON.cross}<div class="n">100</div><div class="bars"><div class="sh">${ICON.shield}<div class="bar"><i style="width:0"></i></div><em>0</em></div><div class="bar hb"><i style="width:100%"></i></div></div></div>
<div class="cn">${ICON.coin}<b>0</b><em></em></div>
<div class="am"><div>${wsvg('rifle')}<div class="wn">—</div></div><div class="mag">30</div><div class="res">/ 90</div></div>`;
function retrig(el,cls){el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)}
let roundN=1,scoreLabel=null,curW=null,lastRE=null;
const hud={
 show(){$('.hud').classList.add('on')}, hide(){$('.hud').classList.remove('on')},
 setHealth(hp,max){max=max||100;hp=Math.max(0,Math.round(hp));const f=hp/max;$('.hp .n').textContent=hp;$('.hp .hb i').style.width=f*100+'%';$('.hp').classList.toggle('low',f<=.3);$('.vig').style.opacity=f<.5?(1-f*2)*.9:0},
 setAmmo(mag,res){const m=$('.am .mag'),r=$('.am .res');if(mag==null||mag===Infinity){m.textContent='∞';r.textContent='';return}m.textContent=mag;r.textContent=res==null?'':'/ '+res;const am=$('.am');am.classList.toggle('empty',mag===0);am.classList.toggle('low',mag>0&&hud._cap&&mag<=hud._cap*.25)},
 setMagSize(n){hud._cap=n},
 setArmor(v,max){const h=$('.hp');v=Math.max(0,Math.ceil(v||0));h.classList.toggle('arm',max>0);if(!(max>0))return;$('.hp .sh .bar i').style.width=Math.min(100,v/max*100)+'%';$('.hp .sh em').textContent=v;h.classList.toggle('shoff',v<=0)},
 coins(total,gain,head){const c=$('.cn');$('.cn b').textContent=total;c.classList.add('on');if(gain){const e=$('.cn em');e.textContent='+'+gain+(head?' · '+T('ui.hscoin'):'');e.classList.toggle('head',!!head);retrig(e,'go');retrig(c,'pop')}},
 setWeapon(id){curW=id;const w=CAT.weapons.find(x=>x.id===id)||{id,name:id};const box=$('.am>div');box.innerHTML=wsvg(w.icon||w.id)+`<div class="wn">${esc(tn('weapons',w))}</div>`;if(w.slot==='melee')hud.setAmmo(null)},
 setScore(a,b,label){$('.sc .a').textContent=a;$('.sc .b').textContent=b;if(label!=null){scoreLabel=label;$('.sc .lb').textContent=typeof label==='number'?T('ui.firstto',{n:label}):label}},
 setRound(n){roundN=n;scoreLabel=null;$('.sc .lb').textContent=T('ui.round',{n})},
 setTimer(sec){sec=Math.max(0,Math.ceil(sec));const t=$('.sc .t');t.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');t.classList.toggle('hot',sec<=10)},
 setCrosshairSpread(s){$('.xh').style.setProperty('--g',(6+Math.max(0,Math.min(1,s))*22)+'px')},
 setCrosshairVisible(v){$('.xh').style.display=v?'':'none'},
 setReloading(on){$('.rl').classList.toggle('on',!!on)},
 hit(kill,head){const h=$('.hm');h.classList.toggle('kill',!!kill);h.classList.toggle('head',!!head);retrig(h,'go');if(head){const x=$('.hsx');x.textContent=T(kill?'ui.hskill':'ui.hs');x.classList.toggle('kill',!!kill);retrig(x,'go')}},
 damage(ang){const d=document.createElement('i');d.style.transform=`rotate(${ang||0}rad)`;$('.dmg').appendChild(d);setTimeout(()=>d.remove(),1000)},
 killFeed(k){const f=$('.kf'),d=document.createElement('div');const t=x=>x==='a'?' class="ta"':x==='b'?' class="tb"':'';
  if(k.killerIsMe||k.victimIsMe)d.className='me';
  d.innerHTML=`<span${t(k.killerTeam)}>${esc(k.killer)}</span>${wsvg(k.weapon)}${k.headshot?ICON.skull.replace('<svg','<svg class="hs"'):''}<span${t(k.victimTeam)}>${esc(k.victim)}</span>`;
  f.prepend(d);while(f.children.length>5)f.lastChild.remove();setTimeout(()=>{d.style.opacity=0;setTimeout(()=>d.remove(),400)},5000)},
 toast(text,color){const t=$('.toast');t.textContent=text;t.style.color=color||'';retrig(t,'go')},
};

/* ---- modals ---- */
function showPause(){
 const p=$('.pause');p.innerHTML=`<div class="box"><h2>${T('ui.paused')}</h2>${setHTML()}<button class="btn pri" data-act="resume">${T('ui.resume')}</button><button class="btn" data-act="quit">${T('ui.quit')}</button></div>`;
 $$('input[type=range]',p).forEach(paintRange);show('pause');
}
function showRoundEnd(r){
 r=r||{};lastRE=r;const st=(r.stats||[]).slice().sort((x,y)=>(y.kills-x.kills)||(x.deaths-y.deaths));
 const sc=r.scores?`<div class="big"><span class="a">${r.scores.a}</span><i>:</i><span class="b">${r.scores.b}</span></div>`:'';
 const tb=st.length?`<table><tr><th>${T('ui.player')}</th><th>${T('ui.kills')}</th><th>${T('ui.deaths')}</th></tr>${st.map(s=>`<tr class="${s.me?'me':''}"><td><span class="dot ${s.team==='a'?'ta':s.team==='b'?'tb':''}"></span>${esc(s.name)}</td><td>${s.kills|0}</td><td>${s.deaths|0}</td></tr>`).join('')}</table>`:'';
 const p=$('.roundend');
 const cn=r.coins?`<div class="earn">${ICON.coin}<b>${T('ui.earned',{n:r.coins.earned})}</b><span>${ICON.coin}${r.coins.total}</span></div>`:'';
 p.innerHTML=`<div class="box res"><h2 class="${r.win===true?'win':r.win===false?'lose':''}">${esc(r.title||T(r.win===true?'ui.victory':r.win===false?'ui.defeat':'ui.draw'))}</h2>${sc}${cn}${tb}
 ${r.final?`<button class="btn pri" data-act="again">${T('ui.again')}</button>`:`<button class="btn pri" data-act="next-round">${T('ui.next')}</button>`}<button class="btn" data-act="quit">${T('ui.menu')}</button></div>`;
 hud.setReloading(false);show('roundend');
}
function show(name){
 screen=name;
 $$('.scr:not(.hud)').forEach(s=>s.classList.toggle('on',s.classList.contains(name)));
 if(name==='menu'){hud.hide();renderMenu()}
 if(name==='none'||name==='pause'||name==='roundend'){/* HUD stays as is */}
}

/* ---- events ---- */
function onClick(e){
 const b=e.target.closest('button');if(!b||!root.contains(b))return;
 const d=b.dataset;
 for(const x of EXT())if(x.click&&x.click(b,e))return;
 if(d.tab){tab=d.tab;renderMenu();return}
 if(d.lang){I&&I.set(d.lang);return}
 if(d.sz){const k=d.sz[0],up=d.sz[1]==='+';
  if(k==='p')cfg.players=clamp(cfg.players+(up?1:-1),PMIN,PMAX);
  else{if(cfg.mode==='duel'){cfg.mode='teams';cfg.teams={a:1,b:1}}cfg.teams[k]=clamp(cfg.teams[k]+(up?1:-1),1,TMAX)}
  store.set('match',cfg);renderMenu();return}
 if(d.wpn&&!owns(d.wpn)){tab='shop';shopFocus=d.wpn;renderMenu();return}
 if(d.buy&&EC()){const E=EC(),r=E.buy(d.buy);if(r.ok){justBought=d.buy;const w=CAT.weapons.find(x=>x.id===d.buy);if(w){cfg.loadout[w.slot]=w.id;store.set('match',cfg)}emit('buy',{id:d.buy})}renderMenu();return}
 if(d.equip){cfg.loadout[d.slot]=d.equip;store.set('match',cfg);renderMenu();return}
 if(d.armor&&EC()){EC().equipArmor(d.armor);renderMenu();return}
 if(d.mode){cfg.mode=d.mode}else if(d.map){cfg.map=d.map}else if(d.diff){cfg.difficulty=d.diff}else if(d.wpn){cfg.loadout[d.slot]=d.wpn}
 if(d.mode||d.map||d.diff||d.wpn){store.set('match',cfg);renderMenu();return}
 switch(d.act){
  case 'start':start();break;
  case 'online':emit('online');break;
  case 'resume':show('none');emit('resume');break;
  case 'quit':show('menu');emit('quit');break;
  case 'next-round':show('none');emit('next-round');break;
  case 'again':start(lastStart);break;
 }
}
function start(c){
 if(!c){c=JSON.parse(JSON.stringify(cfg));if(c.mode==='duel')c.teams={a:1,b:1};if(isFfa(c.mode))delete c.teams;else delete c.players}lastStart=c;
 roundN=1;hud.setRound(1);hud.setScore(0,0);hud.setHealth(100,100);hud.setReloading(false);$('.kf').innerHTML='';
 show('none');hud.show();emit('start',c);
}
function onInput(e){
 const k=e.target.dataset&&e.target.dataset.set;if(!k)return;
 const o=OPTS.find(x=>x[0]===k);settings[k]=+e.target.value;paintRange(e.target);
 $$(`[data-out="${k}"]`).forEach(x=>x.textContent=o[5](settings[k]));
 store.set('settings',settings);emit('settings',Object.assign({},settings));
}

function relang(){
 if(!root)return;
 $('.rl').textContent=T('ui.reloading');
 if(scoreLabel==null)$('.sc .lb').textContent=T('ui.round',{n:roundN});else if(typeof scoreLabel==='number')$('.sc .lb').textContent=T('ui.firstto',{n:scoreLabel});
 if(curW)$('.am .wn').textContent=(x=>x?tn('weapons',x):curW)(CAT.weapons.find(x=>x.id===curW));
 if(screen==='menu')renderMenu();
 if(screen==='pause')showPause();
 if(screen==='roundend'&&lastRE)showRoundEnd(lastRE);
}
const UI={
 init(){
  if(root)return UI;
  root=document.createElement('div');root.id='ui';
  root.innerHTML='<div class="scr hud"></div><div class="scr menu"></div><div class="scr modal pause"></div><div class="scr modal roundend"></div>';
  document.body.appendChild(root);
  $('.hud').innerHTML=hudHTML;
  root.addEventListener('click',onClick);root.addEventListener('input',onInput);
  // stop menu clicks from reaching the game canvas (pointer lock)
  root.addEventListener('mousedown',e=>{if(e.target.closest('.scr.on:not(.hud)'))e.stopPropagation()});
  if(I)I.on('change',relang);
  if(EC())EC().on('change',()=>{fixCfg();if(screen==='menu')renderMenu();hud.coins(EC().coins)});hud.coins(EC()?EC().coins:0);
  relang();fixCfg();return UI;
 },
 setCatalog(c){c=c||{};const D={maps:CAT.maps,weapons:CAT.weapons};Object.keys(c).forEach(k=>{if(c[k]!=null)CAT[k]=c[k]});
  ['maps','weapons'].forEach(k=>{if(c[k])CAT[k]=c[k].map((x,i)=>Object.assign({},D[k].find(d=>d.id===x.id)||(k==='maps'?D.maps[i%D.maps.length]:{}),x))});fixCfg();if(screen==='menu')renderMenu();return UI},
 on(e,f){(ls[e]=ls[e]||[]).push(f);return UI},
 off(e,f){ls[e]=(ls[e]||[]).filter(x=>x!==f);return UI},
 getSettings(){return Object.assign({},settings)},
 getConfig(){return JSON.parse(JSON.stringify(cfg))},
 get screen(){return screen},
 isBlocking(){return screen==='menu'||screen==='pause'||screen==='roundend'},
 showMenu(){show('menu');return UI},
 showPause(){if(screen==='none')showPause();return UI},
 hidePause(){if(screen==='pause')show('none');return UI},
 hideAll(){show('none');return UI},
 showRoundEnd,start,
 refresh(){if(screen==='menu')renderMenu();return UI},
 get tab(){return tab},
 setTab(t){tab=t;if(screen==='menu')renderMenu();return UI},
 getLoadout(){return Object.assign({},cfg.loadout)},
 hud,
};
window.UI=UI;
})();
