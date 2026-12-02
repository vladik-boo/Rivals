# Changelog

Release notes for VERSUS, in English (`### en`) and Russian (`### ru`). The build bakes them into `index.html`
and publishes the newest ones in `version.json`, so players see them in the game's update banner.

**Shipping a player-visible change?** Add one short bullet in BOTH languages under `## Unreleased` in the same
commit. After the next green deploy, CI turns `Unreleased` into the next version (patch bump; write
`## Unreleased (minor)` for a minor bump), commits it, deploys, tags it and creates the GitHub release.
Keep the empty `## Unreleased` template at the top.

## Unreleased

### en

### ru

## 0.7.0 — 2026-12-02

### en
- Four new maps: Station (train platforms, parked trains you can climb and footbridges over the tracks), Mesa (a huge desert canyon with a walled fort, climbable mesas and camp watchtowers, built for big free-for-alls), Skyline (rooftops at dusk joined by bridges, cars and barriers in the streets) and Foundry (steel works with a catwalk ring, a furnace platform and conveyors). Bots know their way around all of them, and their crates, sandbags, barrels and barriers can be shot apart
- Every map now has team flag and vault spots, ready for the upcoming objective modes
- Locker: a new menu tab to style your fighter. Pick shirt, pants, shoes, skin and hair colours, 7 hairstyles, headgear (cap, beanie, headphones, helmet, top hat, horns, halo, crown…), face items (shades, goggles, bandana, neon visor…) and back items (backpack, sword, cape, jetpack, wings). Try items on before buying them with coins. Other players see your look online
- Weapon skins: 13 skins (carbon, crimson, ocean, three camos, toxic, neon wave, gold, plus 4 exclusive animated ones from codes). Pick a skin per weapon or use it on all of them; you see it in your hands and others see it on you
- Codes: press the Codes button in the menu and type a code for coins, exclusive skins or an emote. Each code works once. One secret code is hidden somewhere in the game
- Emotes: press B in a match to dance; you see yourself from the outside while it plays. The exclusive Error 999 glitch emote comes from a code
- Four new modes in the menu and the online lobby. Capture the Flag: grab the enemy flag and bring it to your base while your own flag is home, 3 captures win; a dropped flag can be returned by touching it. Vault Raid: shoot, blast and smash the enemy vault before they crack yours. Wipeout: every takedown scores for your team, first team to the goal wins. Last Stand: up to 12 fighters, one life, a storm fence shrinks the arena, last one standing wins
- On-screen markers point to flags, vaults and the safe zone with distances; bots play the objectives (carry flags home, defend, attack vaults, flee the storm). Team sizes stay custom (N vs M)

### ru
- Четыре новые карты: Вокзал (платформы, поезда, на которые можно залезть, и мостики над путями), Меса (огромный пустынный каньон с крепостью, плато и вышками у лагерей, для больших боёв «каждый сам за себя»), Крыши (крыши на закате, мосты между ними, машины и барьеры на улицах) и Литейный цех (сталелитейный цех с кольцом мостков, платформой печи и конвейерами). Боты ориентируются на всех картах, а ящики, мешки с песком, бочки и барьеры можно расстрелять
- На каждой карте теперь есть места для флагов и сейфов команд, для будущих режимов с целями
- Гардероб: новая вкладка меню, чтобы настроить своего бойца. Цвет кофты, штанов, обуви, кожи и волос, 7 причёсок, головные уборы (кепка, шапка, наушники, каска, цилиндр, рога, нимб, корона…), предметы на лицо (очки, гогглы, бандана, неоновый визор…) и на спину (рюкзак, меч, плащ, джетпак, крылья). Вещи можно примерить перед покупкой за монеты. В онлайне другие игроки видят ваш образ
- Скины оружия: 13 скинов (карбон, багровый, океан, три камуфляжа, токсичный, неоновая волна, золото и 4 эксклюзивных анимированных по кодам). Скин выбирается для каждого оружия или сразу для всех; он виден у вас в руках и другим игрокам
- Коды: нажмите «Коды» в меню и введите код, чтобы получить монеты, эксклюзивные скины или эмоцию. Каждый код работает один раз. Один секретный код спрятан где-то в игре
- Эмоции: нажмите B в матче, чтобы потанцевать; пока идёт эмоция, вы видите себя со стороны. Эксклюзивная глитч-эмоция «Ошибка 999» открывается кодом
- Четыре новых режима в меню и в онлайн-лобби. Захват флага: унесите вражеский флаг на свою базу, пока ваш флаг на месте, 3 захвата для победы; брошенный флаг возвращается касанием. Налёт на сейф: расстреляйте, взорвите и разбейте вражеский сейф раньше, чем взломают ваш. Зачистка: каждое устранение приносит очко команде, первая команда до цели побеждает. Последний герой: до 12 бойцов, одна жизнь, энергетическая буря сжимает арену, побеждает последний выживший
- Метки на экране показывают флаги, сейфы и безопасную зону с расстоянием; боты играют на цель (несут флаг домой, защищают, атакуют сейф, убегают от бури). Размеры команд по-прежнему настраиваются (N на M)

## 0.6.1 — 2026-12-02

### en
- Headshots: hitting the head now deals 2× damage (snipers, revolver, marksman rifle and railgun even more; shotguns 1.6× per pellet). A headshot kill pays 25 coins, a body kill stays at 10. Headshots get a gold hit marker, a HEADSHOT label under the crosshair and a "+25 · headshot!" coin popup

### ru
- Хедшоты: попадание в голову теперь наносит 2× урона (снайперки, револьвер, марксманская винтовка и рельсотрон ещё больше; дробовики 1.6× за дробинку). Убийство в голову даёт 25 монет, в тело по-прежнему 10. У хедшота золотой хитмаркер, надпись «В ГОЛОВУ» под прицелом и всплывающее «+25 · в голову!»

## 0.6.0 — 2026-12-01

### en
- Destruction: bullets now dent walls and floors and knock chips and dust off them. Rockets, grenade launcher shells and frag grenades leave scorched craters and throw debris around
- Small cover breaks: wooden crates and target boards, sandbags, plastic barriers and low brick walls get cracked by gunfire and blown apart by explosions. Buildings, outer walls and stairs never break. Cover comes back every round, and in free-for-all it grows back after about 35 seconds. Online, everyone sees the same broken cover

### ru
- Разрушения: пули теперь оставляют вмятины на стенах и полу и выбивают из них осколки и пыль. Ракеты, гранатомёт и осколочные гранаты оставляют выжженные воронки и разбрасывают обломки
- Мелкие укрытия ломаются: деревянные ящики и мишени, мешки с песком, пластиковые барьеры и низкие кирпичные стенки трескаются от стрельбы и разлетаются от взрывов. Здания, внешние стены и лестницы не ломаются. Укрытия восстанавливаются каждый раунд, а в режиме «каждый за себя» — примерно через 35 секунд. По сети все видят одни и те же разрушения

## 0.5.0 — 2026-12-01

### en
- Riot shield (melee & utility slot): while you hold it, bullets and pellets from the front can't get through; click to bash and shove enemies back. Railguns, explosions (half damage) and the sledgehammer get past it, and shots from the side or back still hit
- More melee & utility items: sledgehammer (sends enemies flying, breaks shields), dash dagger (click to lunge forward and stab), spear (longest reach)
- 4 new guns: burst rifle (3-round bursts), minigun (spins up, 150 rounds, slows you down), railgun (pierces through enemies and shields) and a sawed-off shotgun as a secondary
- All new items are in the Shop and Loadout, and bots use them: they raise shields while retreating and switch to explosives or flank when you hide behind yours. Online, your secondary and melee picks now come with you

### ru
- Щит (слот ближнего боя и снаряжения): пока вы его держите, пули и дробь спереди не проходят; клик — удар щитом, отталкивает врага. Рельсотрон, взрывы (половина урона) и кувалда пробивают защиту, а выстрелы сбоку и сзади попадают как обычно
- Больше предметов ближнего боя и снаряжения: кувалда (отбрасывает врагов, пробивает щит), кинжал-рывок (клик — рывок вперёд и удар), копьё (самый длинный удар)
- 4 новые пушки: винтовка с отсечкой (очереди по 3), миниган (раскручивается, 150 патронов, замедляет), рельсотрон (пробивает врагов и щиты) и обрез как вторичное оружие
- Всё новое есть в магазине и арсенале, боты тоже этим пользуются: поднимают щит при отступлении, а если вы прячетесь за щитом, берут взрывчатку или заходят сбоку. По сети теперь сохраняется ваш выбор вторичного оружия и ближнего боя

## 0.4.2 — 2026-11-30

### en
- Gadgets work in online matches: grenades, smoke, traps, stuns and heals are shared by everyone in the room

### ru
- Гаджеты работают в онлайн-матчах: гранаты, дым, капканы, оглушение и лечение видят все игроки в комнате

## 0.4.1 — 2026-11-30

### en
- Gadgets: bandage (+30 HP), medkit (full heal), frag grenade, firecracker (stuns: shaky aim, slower, ringing), smoke bomb (blocks sight, bots too) and snare trap (holds an enemy in place). Keys 4-9 or G, hold to see the throw arc, release to throw; a gadget button on touch screens
- Bandage and frag are free; buy the medkit, firecracker, smoke and trap in the Shop. Charges refill every life, each gadget has a cooldown. Bots use gadgets too

### ru
- Гаджеты: бинт (+30 ОЗ), аптечка (полное лечение), граната, петарда (оглушает: прицел трясётся, медленнее бег, звон в ушах), дымовая шашка (закрывает обзор, в том числе ботам) и капкан (держит врага на месте). Клавиши 4-9 или G, зажмите, чтобы увидеть траекторию, отпустите, чтобы бросить; на сенсорных экранах есть кнопка гаджета
- Бинт и граната бесплатны; аптечку, петарду, дым и капкан можно купить в магазине. Заряды восполняются каждую жизнь, у каждого гаджета есть перезарядка. Боты тоже пользуются гаджетами

## 0.4.0 — 2026-11-30

### en
- Coins: earn them for kills (+10), headshots (+10 more), every 3 kills in a row (+15) and at match end (+60 for a win); harder bots pay more
- Shop tab: spend coins on weapons and armor; the assault rifle, SMG, pistol and knife are free, everything else unlocks with coins
- 7 new weapons: marksman rifle, machine gun, auto shotgun, grenade launcher, revolver, machine pistol and cleaver; bots use them too
- Armor: a shield that soaks damage before health, refills every life and shows as a blue bar next to your health
- Online play: press Play online, show friends the QR code or send the link, and fight together over a direct peer-to-peer connection; the host picks mode, map and bots, everyone picks a name, team and weapon
- Online: the host can hand the host role to another player (★), and if the host leaves, the next player takes over the same room automatically

### ru
- Монеты: даются за убийства (+10), выстрелы в голову (ещё +10), каждые 3 убийства подряд (+15) и в конце матча (+60 за победу); сложные боты дают больше
- Вкладка «Магазин»: покупайте оружие и броню за монеты; штурмовая винтовка, ПП, пистолет и нож бесплатны, остальное открывается за монеты
- 7 новых пушек: марксманская винтовка, пулемёт, автодробовик, гранатомёт, револьвер, автопистолет и тесак; боты тоже ими пользуются
- Броня: щит принимает урон раньше здоровья, восстанавливается каждую жизнь и виден синей полоской рядом со здоровьем
- Игра по сети: нажмите «Играть по сети», покажите друзьям QR-код или отправьте ссылку и играйте вместе по прямому соединению; хост выбирает режим, карту и ботов, каждый выбирает имя, команду и оружие
- По сети: хост может передать роль хоста другому игроку (★), а если хост ушёл, комнату автоматически подхватывает следующий игрок

## 0.3.1 — 2026-11-30

### en
- After you die you watch the match through another player's eyes; switch between players with ◀ ▶ (or arrows, Q/E, mouse click)

### ru
- После смерти вы смотрите матч глазами другого игрока; переключайтесь между игроками кнопками ◀ ▶ (или стрелками, Q/E, кликом мыши)

## 0.3.0 — 2026-11-30

### en
- Touch controls for phones and tablets: joystick to move, drag to look, on-screen buttons; pinch to change the field of view
- Mouse support on iPad, and the page no longer zooms by accident
- The whole game is in English and Russian, and you can switch the language at any time, even mid-match
- Pick team sizes (1 to 6 per side) and the number of fighters in free-for-all (2 to 12); empty slots are filled with bots
- Real forward slide, instant jumps, and jumps pressed slightly early or late still count
- Rocket jumps: your own rockets push you but no longer hurt you, and teammates can't damage each other
- All weapons deal a third of their old damage, so fights last longer
- Bots now move like people: animated legs and arms when walking, running, strafing, crouching, jumping and sliding

### ru
- Сенсорное управление для телефонов и планшетов: джойстик для движения, обзор свайпом, кнопки на экране; щипок меняет угол обзора
- Поддержка мыши на iPad, страница больше не масштабируется случайно
- Вся игра на английском и русском, язык можно переключить в любой момент, даже во время матча
- Выбор размера команд (от 1 до 6 с каждой стороны) и числа бойцов в режиме «все против всех» (от 2 до 12); свободные места занимают боты
- Настоящий подкат вперёд, мгновенный прыжок, и прыжок засчитывается, даже если нажать чуть раньше или позже
- Рокет-джампы: свои ракеты подбрасывают, но больше не ранят, а по союзникам урон не проходит
- Всё оружие наносит в три раза меньше урона, перестрелки стали дольше
- Боты двигаются как люди: анимация ног и рук при ходьбе, беге, стрейфе, приседании, прыжке и подкате

## 0.2.0 — 2026-11-30

### en
- Versions and in-game updates: when a new version is out, a banner appears at the top of the game
- Click the banner to read the release notes, press Update to load the new version
- After an update the game offers to show what's new
- Release notes are available in English and Russian
- Main menu, loadout, settings, HUD, pause and round-end screens
- Four arenas: Plaza, Docks, Temple and Range
- Bots with path-finding, tactics and three difficulty levels
- Procedural textures and sounds

### ru
- Версии и обновления в игре: когда выходит новая версия, сверху появляется баннер
- Нажмите на баннер, чтобы прочитать список изменений, и «Обновить», чтобы загрузить новую версию
- После обновления игра предлагает посмотреть, что нового
- Список изменений доступен на английском и русском
- Главное меню, выбор оружия, настройки, HUD, пауза и экран конца раунда
- Четыре арены: Площадь, Доки, Храм и Полигон
- Боты с поиском пути, тактикой и тремя уровнями сложности
- Процедурные текстуры и звуки

## 0.1.0 — 2026-11-30

### en
- First playable build: 3D engine, movement, seven weapons, duel, teams and free-for-all modes

### ru
- Первая играбельная версия: 3D-движок, передвижение, семь видов оружия, режимы дуэль, команды и все против всех
