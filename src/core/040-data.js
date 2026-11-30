// global weapon damage multiplier (all weapons, players and bots). 1/3 per user request 2026-11-30
const DMG_SCALE=1/3;
// data
const W={
ar:{n:'Pulse',t:'Assault rifle',auto:1,dmg:23,rate:.095,mag:30,rel:1.7,sp:.02,ads:.004,zoom:1.4,kick:.012,fo:35,mz:-.64,lh:-.36,pr:16},
smg:{n:'Wasp',t:'SMG',auto:1,dmg:16,rate:.065,mag:36,rel:1.4,sp:.032,ads:.013,zoom:1.25,kick:.009,fo:18,mz:-.4,lh:-.27,pr:9},
sg:{n:'Ram',t:'Shotgun',dmg:12,pel:10,rate:.85,mag:6,rel:2.1,sp:.075,ads:.06,zoom:1.15,kick:.06,fo:10,mz:-.72,lh:-.38,pr:4},
sr:{n:'Needle',t:'Sniper rifle',dmg:95,rate:1.25,mag:5,rel:2.4,sp:.08,ads:0,zoom:4,scope:1,kick:.07,fo:999,hs:2.2,mz:-.94,lh:-.4,pr:30},
rl:{n:'Boomtube',t:'Rocket launcher',proj:1,dmg:105,rate:1,mag:4,rel:2.5,sp:.006,ads:.002,zoom:1.2,kick:.06,mz:-.66,lh:-.3,pr:14},
pi:{n:'Hornet',t:'Pistol',dmg:27,rate:.17,mag:12,rel:1.2,sp:.014,ads:.004,zoom:1.25,kick:.025,fo:25,mz:-.21,lh:0,pr:12},
kn:{n:'Blade',t:'Melee',melee:1,auto:1,dmg:55,rate:.5,rng:2.7,mz:-.4,lh:0,pr:0}};
for(const k in W)W[k].k=k;
const AC_={ar:0x39d0ff,smg:0xff5fb0,sg:0xffa030,sr:0x6dff7a,rl:0xff4040,pi:0xffe14a,kn:0x39d0ff};
// gun parts: x,y,z,sx,sy,sz,color ('A' accent, 'E' emissive accent)
const GM={
ar:[[0,.02,-.2,.075,.11,.5,0x2a2e38],[0,.035,-.54,.04,.04,.22,0x15171c],[0,0,.13,.065,.1,.2,0x2a2e38],[0,-.1,-.16,.05,.16,.08,'A'],[0,.1,-.14,.035,.05,.14,0x15171c],[.04,.03,-.22,.006,.025,.3,'E'],[-.04,.03,-.22,.006,.025,.3,'E'],[0,-.08,-.02,.05,.12,.06,0x15171c]],
smg:[[0,.02,-.12,.07,.1,.32,0x34303a],[0,.035,-.33,.035,.035,.12,0x15171c],[0,-.13,-.1,.045,.19,.06,'A'],[0,0,.08,.05,.07,.14,0x34303a],[0,.09,-.1,.03,.035,.07,0x15171c],[.037,.02,-.12,.006,.02,.2,'E'],[-.037,.02,-.12,.006,.02,.2,'E'],[0,-.08,0,.05,.11,.06,0x15171c]],
sg:[[0,.01,-.1,.08,.11,.32,0x3a3a40],[0,.045,-.48,.05,.05,.5,0x1a1a1e],[0,-.01,-.42,.045,.045,.4,0x1a1a1e],[0,-.01,-.38,.075,.075,.17,0x8a5a32],[0,-.02,.15,.07,.12,.26,0x8a5a32],[0,.068,-.1,.082,.012,.22,'E'],[0,-.08,-.02,.05,.12,.06,0x1a1a1e]],
sr:[[0,.02,-.15,.07,.1,.45,0x2c3a2e],[0,.04,-.66,.03,.03,.56,0x121412],[0,.12,-.15,.06,.06,.32,0x121412],[0,.12,-.315,.045,.045,.01,'E'],[0,-.01,.17,.065,.13,.3,0x2c3a2e],[0,-.08,-.12,.05,.08,.1,'A'],[0,-.08,-.01,.05,.12,.06,0x121412]],
rl:[[0,.04,-.2,.15,.15,.8,0x4d5a3a],[0,.04,-.62,.17,.17,.05,'A'],[0,.04,.2,.17,.17,.05,0x222222],[0,-.08,-.05,.05,.12,.06,0x222222],[-.09,.1,-.25,.02,.06,.05,0x222222],[0,.04,-.645,.11,.11,.01,'E']],
pi:[[0,.04,-.08,.055,.065,.24,0x2a2a30],[0,0,-.07,.05,.04,.2,0x3a3a40],[0,-.08,0,.05,.13,.07,0x2a2a30],[0,.075,-.08,.057,.01,.15,'A'],[.029,.04,-.1,.004,.02,.12,'E'],[-.029,.04,-.1,.004,.02,.12,'E']],
kn:[[0,-.02,0,.04,.05,.14,0x202020],[0,0,-.08,.1,.03,.03,'A'],[0,0,-.28,.012,.06,.36,0xdde4ea],[0,-.035,-.28,.014,.012,.34,'E']]};
const GUNS=['ar','smg','sg','sr','rl'];
const DIFF=[{n:'Easy',react:.8,turn:4,err:.075,jump:.05},{n:'Normal',react:.45,turn:7,err:.04,jump:.15},{n:'Hard',react:.22,turn:12,err:.017,jump:.3}];
const MODES=[{n:'Duel 1v1',a:1,b:1},{n:'Teams 3v3',a:3,b:3},{n:'Free for all',ffa:8}];
const NAMES=['Pixel','Bagel','Cactus','Thunder','Hedgehog','Vortex','Falcon','Bumble','Kraken','Tofu','Rocket','Dino','Beaver','Phantom','Pretzel'];
const FFAC=[0x3b82f6,0xef4444,0xf59e0b,0x10b981,0xa855f7,0xec4899,0x14b8a6,0x84cc16,0xf97316,0x6366f1,0xfacc15,0x22d3ee];
const SKINS=[0xf1c9a5,0xe0ac69,0xc68642,0x8d5524,0xffdbac];

