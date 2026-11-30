// i18n — core's own visible strings (English + Russian) via the shared I18N module; English fallback without it
const tr=(k,v)=>{if(window.I18N)return I18N.t(k,v);return String(TRS[k]||k).replace(/\{(\w+)\}/g,(m,x)=>v&&v[x]!=null?v[x]:m)};
const TRS={'c.fight':'FIGHT!','c.firstTo':'First to {n} kills','c.round':'ROUND {n}','c.score':'Blue {a} : {b} Red','c.redRound':'RED WINS THE ROUND','c.blueRound':'BLUE WINS THE ROUND',
 'c.elim':'Eliminated {name}','c.elimHead':'Eliminated {name} (headshot)','c.elimBy':'Eliminated by {name}','c.world':'the world','c.respawn':'Respawn in {n}','c.victory':'VICTORY!','c.defeat':'DEFEAT',
 'c.reloading':'RELOADING…','c.you':'You','c.player':'Player','c.kills':'Kills','c.deaths':'Deaths','c.weapon':'Weapon','c.leader':'Leader',
 'c.spectating':'Spectating','t.move':'MOVE','t.fire':'FIRE','t.aim':'AIM','t.jump':'JUMP','t.slide':'SLIDE'};
if(window.I18N)I18N.add({en:TRS,ru:{'c.fight':'В БОЙ!','c.firstTo':'Первый до {n} убийств','c.round':'РАУНД {n}','c.score':'Синие {a} : {b} Красные','c.redRound':'РАУНД ЗА КРАСНЫМИ','c.blueRound':'РАУНД ЗА СИНИМИ',
 'c.elim':'Устранён: {name}','c.elimHead':'Устранён: {name} (в голову)','c.elimBy':'Вас устранил {name}','c.world':'мир','c.respawn':'Возрождение через {n}','c.victory':'ПОБЕДА!','c.defeat':'ПОРАЖЕНИЕ',
 'c.reloading':'ПЕРЕЗАРЯДКА…','c.you':'Вы','c.player':'Игрок','c.kills':'Убийства','c.deaths':'Смерти','c.weapon':'Оружие','c.leader':'Лидер',
 'c.spectating':'Наблюдение','t.move':'ХОД','t.fire':'ОГОНЬ','t.aim':'ПРИЦЕЛ','t.jump':'ПРЫЖОК','t.slide':'ПОДКАТ'}});
