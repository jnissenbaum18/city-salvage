// The game map: everything in the game on one page. It draws itself in the browser from the game's own files, so what it says
// about costs, health, recipes and who beats whom is always what's built. The words round them are written by hand: read them
// again when the rules change. `npm run game-map` makes a dated copy in docs/game-map.

import { drawBody } from '../../src/client/body-shapes.ts'
import { inDetail } from '../../src/client/stamps.ts'
import { drawBuilding } from '../../src/client/building-shapes.ts'
import { TEAM_LOOK, ITEM_COLOR } from '../../src/client/look.ts'
import { bodyOf, buildingOf, kindOf, TRAINABLE, againstKind } from '../../src/sim/content/kinds.ts'
import { HERO, HEROES } from '../../src/sim/content/heroes.ts'
import { ABILITIES } from '../../src/sim/content/abilities.ts'
import { stepsOf, talentOf } from '../../src/sim/content/talents.ts'
import { ITEMS, ITEM_NAMES } from '../../src/sim/content/items.ts'
import { TUNING as T } from '../../src/sim/content/tuning.ts'
import { WAVES } from '../../src/sim/content/waves.ts'
import { priceText } from '../../src/client/commands.ts'
import { priced } from '../../src/sim/shared/prices.ts'
import { GAINS, GEAR, SHOP_GEAR } from '../../src/sim/content/gear.ts'
import { dealFor } from '../../src/sim/shared/shop.ts'
const pic=(k:any,w=64,h=64)=>{let made='';inDetail(2,()=>{made=paintPic(k,w,h)});return made}
const paintPic=(k:any,w:number,h:number)=>{const c=document.createElement('canvas');c.width=w*2;c.height=h*2;const g=c.getContext('2d')!;g.scale(2,2)
 const s=kindOf(k);if(s.shape==='body'){const z=Math.min(1.1,h/72)*(k==='bigMonster'?.6:k==='trebuchet'?.72:1);g.translate(w/2,h-8);g.scale(z,z);drawBody(g,k,TEAM_LOOK[0],1,0,0,0)}
 else{const px=s.size*40,z=Math.min((w-4)/px,(h-4)/(px*.68+ (s.size>1?56:26)));g.translate(w/2,h-3-px*.34*z);g.scale(z,z);drawBuilding(g,{kind:k,look:TEAM_LOOK[0],tier:1,marks:0,dir:0,busy:false},0,0,40,1)}
 return `<img src="${c.toDataURL()}" width="${w}" height="${h}" alt="">`}
const cost=(k:any)=>priceText(priced(kindOf(k).cost!))
const needs=(k:any)=>{const s:any=kindOf(k);return !s.needs?(s.role==='builder'?'First Engineer talent':'Anyone'):s.needs==='engineer'?'First Engineer talent':`${talentOf(s.needs).talent.name} talent`}
const chip=(i:any)=>`<i class="chip" style="--c:${ITEM_COLOR[i as 'ore']}">${i==='plates'?'plates':ITEM_NAMES[i as 'ore']}</i>`
// ---- factory map
const W=190,H=100,X=[0,240,480,735,976],Y=(r:number)=>r*124
const place:any={lumberCamp:[0,0],quarry:[0,1],ironMine:[0,3],coalPit:[0,4.2],sawmill:[1,0],masonry:[1,1],smelter:[1,3],fletcher:[2,0],weaponsmith:[2,1],steelworks:[2,2],gearworks:[2,3],shellworks:[2,4.2],armorer:[3,2],siegeWorks:[3,3]}
const from:any={lumberCamp:'Forest',quarry:'Rock',ironMine:'Iron patch',coalPit:'Coal patch'}
const uses:[number,string,string][]=[[0,'arrow','<b>Archer Tower</b> ammunition'],[1,'weapons','<b>Giants, Outriders</b>, top Gear'],[2,'plates','<b>Shieldbearers</b>, top Gear'],[3,'parts','<b>Catapults, Trebuchets</b>'],[4.2,'shell','<b>Cannon Tower</b> ammunition']]
let svg='',cards=''
const edge=(a:number[],b:number[],item:string,dash=false)=>{const m=(a[0]!+b[0]!)/2;line(`M${a[0]} ${a[1]} C${m} ${a[1]} ${m} ${b[1]} ${b[0]} ${b[1]}`,item,dash)}
const line=(d:string,item:string,dash=false)=>{if(dash)svg+=`<path d="${d}" stroke="#23262e" stroke-width="3" stroke-dasharray="7 5"/>`;else svg+=`<path d="${d}" stroke="#3a3f38" stroke-width="7"/><path d="${d}" stroke="${ITEM_COLOR[item as 'ore']}" stroke-width="4"/>`}
/** round the cards: along a gap between rows, then along a gap between columns */
const around=(a:number[],gapY:number,gapX:number,b:number[],item:string)=>line(`M${a[0]} ${a[1]} H${a[0]!+18} V${gapY} H${gapX} V${b[1]} H${b[0]}`,item)
const R0=(k:string)=>{const [c,r]=place[k];return [X[c]!+W,Y(r)+H/2]},L0=(k:string,o=0)=>{const [c,r]=place[k];return [X[c]!,Y(r)+H/2+o]}
for(const k of Object.keys(place)){const mk=buildingOf(k as any).makes!;const [c,r]=place[k]
 for(const it of ITEMS)if(mk.from[it]){const src=Object.keys(place).find(q=>buildingOf(q as any).makes!.item===it)!;const two=ITEMS.filter(i=>mk.from[i]).length>1;const o=!two?0:it==='planks'||it==='iron'&&k!=='weaponsmith'?-14:14;if(it==='planks'&&place[k][0]===3)around(R0(src),Y(1)-12,X[3]!-24,L0(k,o),it);else if(it==='coal'&&k==='steelworks')around(R0(src),Y(4.2)-12,X[2]!-22,L0(k,o),it);else edge(R0(src),L0(k,o),it)}
 if(k==='smelter')edge(R0('coalPit'),L0('smelter',28),'coal',true)
 const ins=ITEMS.filter(i=>mk.from[i]).map(chip).join('')
 cards+=`<div class="m" style="left:${X[c]}px;top:${Y(r)}px">${pic(k,50,60)}<div><b>${kindOf(k as any).name}</b><small>${from[k]?`on ${k==='lumberCamp'?'the edge of a forest':from[k].toLowerCase()}`:ins}</small><small class="out">→ ${mk.amount>1?mk.amount+' ':''}${chip(mk.item)}${mk.burns?`<em title="Burns coal">coal ×1 per ${mk.burns}</em>`:''}</small></div></div>`}
for(const [r,it,t] of uses){const src=Object.keys(place).find(q=>buildingOf(q as any).makes!.item===it)!;edge(R0(src),[X[4]!,Y(r)+H/2],it);cards+=`<div class="u" style="left:${X[4]}px;top:${Y(r)+16}px"><span>${t}</span></div>`}
const fmap=`<div class="scroll"><div class="fmap" style="height:${Y(4.2)+H+4}px"><svg width="1166" height="${Y(4.2)+H}">${svg}</svg>${cards}</div></div>`
// ---- fights
const fighters=['grunt','archer','giant','outrider','shieldbearer','catapult','champion','trebuchet','tower','archerTower','cannonTower'] as any[]
const nm=(k:any)=>k==='champion'?'Heroes':kindOf(k).name+'s'
const unitRow=(k:any)=>{const b:any=bodyOf(k);const beats=b.attack?fighters.filter(v=>kindOf(v).shape==='body'&&againstKind(b.attack,v)>=1.3).map(nm):[];if(b.attack?.againstBuildings>=1.3)beats.push('Buildings')
 const by=fighters.filter(a=>(kindOf(a).attack as any)&&againstKind(kindOf(a).attack as any,k)>=1.3).map(nm);const res=fighters.filter(a=>againstKind(kindOf(a).attack as any,k)<=.67).map(nm)
 return `<tr><td>${pic(k,46,46)}</td><th>${b.name}</th><td>${cost(k)}</td><td class=n>${b.population??''}</td><td class=n>${b.health}</td><td>${b.heal?'Heals friends, can’t fight':b.role==='builder'?'Builds and repairs, can’t fight':beats.join(', ')||'Nothing special'}</td><td>${by.join(', ')||'–'}</td><td>${res.join(', ')||'–'}</td><td>${needs(k)}</td></tr>`}
const heroCard=(h:any)=>{const {role,q,w,e,r}=HERO[h as 'champion'];const b=bodyOf(h);const a=(k:any)=>`<b>${ABILITIES[k as 'bolt'].name}:</b> ${ABILITIES[k as 'bolt'].about[0]!.toLowerCase()}${ABILITIES[k as 'bolt'].about.slice(1)}.`
 return `<article class="hero">${pic(h,72,84)}<div><h4>${b.name} <span>${role}</span></h4><p>${HERO[h as 'champion'].about}</p><dl><dt>Q</dt><dd>${a(q)}</dd><dt>W</dt><dd>${a(w)}</dd><dt>E</dt><dd>${e.map(a).join('<br><i>or</i> ')}</dd><dt>R</dt><dd>${r.map(a).join('<br><i>or</i> ')}</dd></dl><p class="st">${b.health} health · ${b.attack!.damage} damage · reach ${b.attack!.reach}</p></div></article>`}
const bRow=(k:any)=>`<tr><td>${pic(k,46,50)}</td><th>${kindOf(k).name}</th><td>${cost(k)}</td><td class=n>${kindOf(k).health}</td><td>${needs(k)}</td><td>${say[k]??''}</td></tr>`
const say:any={goldMine:'5 gold every 5 seconds for its owner, half that for each teammate. No belts needed.',barracks:'Trains Units. More of them train more at once.',house:`+${T.population.house} population, +${T.population.house*T.population.houseForTeammates} for each teammate.`,storage:'Holds 150 more of every good, takes belts, and lets the team build around it.',forge:'Lets the whole team buy Gear past level 1.',tower:'Always shoots. Its shots burst, so it beats crowds.',archerTower:'Longer range and harder hits, but needs arrows by belt.',cannonTower:'The heaviest. Big bursts, good against Giants. Needs shells by belt.',belt:'Moves one item along. Available to everyone from the start.',splitter:'Shares a line evenly between the belts leaving it.',underpass:'Lets two lines cross.'}
const th=(...h:string[])=>`<tr>${h.map(x=>`<th scope=col>${x}</th>`).join('')}</tr>`
const branch=(b:any,h:any='champion')=>stepsOf(h,b).map((s)=>`<li><span class="pt">${s.points}</span>${s.options.map(o=>`<b title="${o.about.replace(/"/g,'')}">${o.name}</b>`).join(' <i>or</i> ')}</li>`).join('')
const qa=(_n:number,t:string,now:string,why:string,rec:string)=>`<li><h4>${t}</h4><p><b>Now:</b> ${now}</p><p><b>Why it matters:</b> ${why}</p><p class="rec"><b>I’d suggest:</b> ${rec}</p></li>`
const css=`:root{--bg:#f4f1e8;--ink:#20261f;--dim:#5c6458;--line:#d5cfbd;--card:#fffdf7;--blue:#1f5f9e;--hero:#b4561a;--army:#b3344a;--eng:#177568}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}main{max-width:1200px;margin:auto;padding:28px 24px 80px}h1{font-size:34px;line-height:1.15;margin:0 0 8px}h2{font-size:24px;margin:56px 0 6px;padding-top:14px;border-top:3px solid var(--ink)}h3{font-size:18px;margin:26px 0 8px}h4{margin:0;font-size:16px}p{margin:6px 0;max-width:76ch}small{font-size:13px}nav{display:flex;flex-wrap:wrap;gap:4px 18px;margin:16px 0 0}a{color:var(--blue)}
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.box{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:14px 16px}.box.h{border-top:5px solid var(--hero)}.box.a{border-top:5px solid var(--army)}.box.e{border-top:5px solid var(--eng)}.box ul{margin:6px 0 0;padding-left:18px}.arrow{text-align:center;font-size:22px;line-height:1.2;color:var(--dim)}.core{background:var(--ink);color:#fff;text-align:center;padding:14px;border-radius:8px}.shared{background:#e6e0cd;border-radius:8px;padding:12px 16px;text-align:center}
.time{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin-top:14px}.time div{border-top:5px solid var(--blue);padding:8px 14px 0 0}.time div:last-child{border-color:var(--army)}.time b{display:block;font-size:18px}
.scroll{overflow-x:auto;padding:10px 0}.fmap{position:relative;width:1166px}.fmap svg{position:absolute;inset:0}.fmap path{fill:none;stroke-linejoin:round}.m{position:absolute;width:${W}px;height:${H}px;display:flex;gap:6px;align-items:center;background:var(--card);border:1px solid #b9b29c;border-radius:8px;padding:5px 7px}.m b{display:block;font-size:14px;line-height:1.2}.m small{display:flex;flex-wrap:wrap;gap:2px 4px;font-size:12px;line-height:1.3;align-items:center}.m em{font-style:normal;font-size:11px;color:#8a3b12}.u{position:absolute;width:176px;min-height:60px;display:flex;align-items:center;background:#e6e0cd;border-radius:8px;padding:8px 10px;font-size:13.5px;line-height:1.3}
.chip{font-style:normal;white-space:nowrap}.chip:before{content:"";display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--c);border:1px solid #0006;margin-right:3px;vertical-align:-1px}
table{border-collapse:collapse;width:100%;background:var(--card);font-size:14px}td,th{padding:5px 10px;text-align:left;border-bottom:1px solid var(--line);vertical-align:middle}tr:first-child th{font-size:12.5px;color:var(--dim);font-weight:600;vertical-align:bottom}td img{display:block}.n{text-align:right}
.heroes{display:grid;grid-template-columns:repeat(auto-fit,minmax(480px,1fr));gap:12px}.hero{display:flex;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px}.hero img{flex:none}.hero h4 span{font-weight:400;color:var(--hero)}.hero p{margin:2px 0 5px;font-size:14px}.hero dl{display:grid;grid-template-columns:20px 1fr;margin:0;font-size:14px}.hero dt{font-weight:700;color:var(--hero)}.hero dd{margin:0 0 3px}.hero .st{color:var(--dim);font-size:13px}
.tree ol{list-style:none;margin:8px 0 0;padding:0}.tree li{padding:4px 0;border-bottom:1px solid var(--line);font-size:14px}.tree li b{font-weight:600}.pt{display:inline-block;width:20px;color:var(--dim)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.yes{border-left:5px solid var(--army)}.no{border-left:5px solid var(--eng)}
.q{padding-left:26px}.q li{margin:0 0 20px;padding-left:6px}.q li::marker{font-weight:700;font-size:18px}.q p{margin:3px 0}.rec{color:var(--eng)}
@media(max-width:820px){.three,.two,.time{grid-template-columns:1fr}.heroes{grid-template-columns:1fr}.wide{overflow-x:auto}.wide table{min-width:820px}}`
const gearRows=SHOP_GEAR.map((id)=>{const g=GEAR[id];return `<tr><th>${g.name}</th><td>${g.from.map((part)=>GEAR[part].name).join(' + ')||'–'}</td><td>${priceText(dealFor(g.from.map((gear)=>({gear,paid:0})),id).price)}</td><td>${priceText(dealFor([],id).price)}</td><td>${GAINS.filter((gain)=>g.gains[gain]).map((gain)=>`${gain==='sooner'?'−':'+'}${Math.round(g.gains[gain]!*100)}% ${gain==='sooner'?'ability waits':gain}`).join(', ')}</td></tr>`}).join('')
declare const MADE_ON: string
const dated = new Date(`${MADE_ON}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
document.title='Hero, Army, Factory: the game map'
document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
document.body.innerHTML=`<main>
<h1>Hero, Army, Factory: the game map</h1>
<p><b>As of ${dated}.</b> Costs, health and recipes come straight from the game’s files. None of the numbers are balanced yet.</p>
<nav><a href="#match">A match</a><a href="#factory">Factory</a><a href="#build">Buildings</a><a href="#heroes">Heroes</a><a href="#army">Army</a><a href="#damage">Damage</a><a href="#rules">Rules</a><a href="#open">Open questions</a></nav>

<h2 id="match">How a match fits together</h2>
<p>Two teams of one to five. Everyone has a hero, their own gold and their own level. Each level gives a point for any of three branches, and you can mix them.</p>
<div class="three"><div class="box h"><h4>Hero</h4><ul><li>Hunts monsters and enemy heroes</li><li>Earns gold and XP from kills</li><li>Wins trophies for the whole team</li></ul></div><div class="box a"><h4>Army</h4><ul><li>Trains and commands Units</li><li>Earns gold and XP from kills</li><li>Loots stone and planks from what it breaks</li></ul></div><div class="box e"><h4>Engineer</h4><ul><li>Runs mines, belts and machines</li><li>Earns XP for every item made</li><li>Supplies everyone else’s equipment</li></ul></div></div>
<div class="arrow">↓</div>
<div class="shared"><b>Shared by the team:</b> base, stored goods, team level, vision, trophies. &nbsp; <b>Yours alone:</b> gold, level, talents, Gear, Units.</div>
<div class="arrow">↓</div>
<div class="core"><b>Destroy the other team’s Core</b> (${kindOf('core').health} health, 20% more for each extra player)</div>
<div class="time"><div><b>0:00</b>${T.start.gold} gold each, two Grunts, one talent point. The team has ${T.start.goods.stone} stone, ${T.start.goods.planks} planks, ${T.start.goods.weapons} weapons, ${T.start.goods.plates} plates and ${T.start.goods.parts} siege parts (more in bigger teams).</div><div><b>3:00</b>The big monster appears in the middle, and again 3 minutes after each death. It pays gold, XP, goods and 20% more damage for 75 seconds. For the first 60, its killers do 30% more again to buildings.</div><div><b>${WAVES.first / 60}:00</b>A wave of monsters sets out for each base, the same for both, and again every ${WAVES.every / 60} minutes with more of them. Both teams are told ${WAVES.warning} seconds before, and where theirs comes from.</div><div><b>Throughout</b>Monster camps (up to nine on each side) come back ${T.monsters.campBack} seconds after they’re cleared. Fallen heroes return after 8 seconds at first, and longer later.</div><div><b>Late</b>Nothing weakens by itself. To win, you break the base: with Trebuchets, Giants and Catapults, best right after killing the big monster.</div></div>

<h2 id="factory">The factory map</h2>
<p>Follow the lines left to right. Each machine lists what goes in and what comes out. <b>“coal ×1 per 4”</b> means it also burns one coal every four cycles, and stops without it. Logs burn too, half as long. So a coal or log line has to be split to every one of those machines. To keep the map readable, only the Smelter’s fuel line is drawn (dashed).</p>
${fmap}
<p>Stone, planks, iron and steel can also go to the Core or a Storage, where they pay for buildings and Gear. So can weapons, plates and siege parts. Rock, wood, ore, coal, gears, arrows and shells can’t be stored. Patches never run out.</p>
<p>Hero Gear uses the chains too, and is bought in the shop at the Core. Two pieces make a better one, and a Champion holds four. The best need a Forge.</p>
<div class="wide"><table>${th('','Made of','With both parts','From nothing','Adds')}${gearRows}</table></div>

<h2 id="build">What can be built</h2>
<p>The machines in the map above all need the first Engineer talent, except the Steelworks and Armorer, which need the Steelworks talent.</p>
<div class="wide"><table>${th('','Building','Cost','Health','Who can build it','What it does')}${['goldMine','barracks','house','storage','forge','tower','archerTower','cannonTower','belt','splitter','underpass'].map(bRow).join('')}</table></div>
<h3>Walls: made, carried, set down</h3>
<div class="box"><p>${pic('wall',46,50)}</p><p><b>1. Make them</b> in your inventory (I), beside your Core or a Storage: ${cost('wall')} each. &nbsp;<b>2. Carry them.</b> You hold ${T.inventory.holds} items in all. &nbsp;<b>3. Set them down</b> (L, then drag) anywhere near your hero, even far from your base. They go up by themselves in a second.</p><p>${kindOf('wall').health} health. Your own team walks through them, and enemies have to break them. Remove an undamaged one and it goes back in your inventory.</p></div>
<h3>Machine costs</h3>
<div class="wide"><table>${th('','Machine','Cost','Health','Who can build it')}${Object.keys(place).map(k=>`<tr><td>${pic(k,40,44)}</td><th>${kindOf(k as any).name}</th><td>${cost(k)}</td><td class=n>${kindOf(k as any).health}</td><td>${needs(k)}</td></tr>`).join('')}</table></div>

<h2 id="heroes">Heroes</h2>
<p>Picked in the lobby for the whole match. Q and W are yours from the start. E and R each come from a Hero talent, and you choose one of two.</p>
<div class="heroes">${HEROES.map(heroCard).join('')}</div>
<h3>The three talent branches</h3>
<p>Bought top to bottom. The number is the points it costs. The Hero branch shown is the Captain’s: each hero has its own, with the same costs. A player gets 14 points at most, and all three branches cost 34.</p>
<div class="three tree"><div class="box h"><h4>Hero (Captain)</h4><ol>${branch('hero')}</ol></div><div class="box a"><h4>Army</h4><ol>${branch('army')}</ol></div><div class="box e"><h4>Engineer</h4><ol>${branch('engineer')}</ol></div></div>

<h2 id="army">Army: who beats whom</h2>
<p>“Strong against” and “weak to” mean at least 30% extra damage. “Shrugs off” means it takes two thirds or less.</p>
<div class="wide"><table>${th('','Unit','Cost','Popu&shy;lation','Health','Strong against','Weak to','Shrugs off','Unlocked by')}${TRAINABLE.map(unitRow).join('')}</table></div>
<p><b>The Trebuchet</b> is a late Army talent, chosen instead of Levies. It outranges everything a base can shoot with, and never aims at Units. It throws further than it sees, so someone has to go ahead and look.</p>
<p>Population starts at 16 for someone alone, and 8 for each player in a team. Houses, team levels and the Horde talent raise it.</p>

<h2 id="damage">What can be damaged</h2>
<div class="two"><div class="box yes"><h4>Can be hurt or destroyed</h4><ul><li><b>Every building</b>, belts, walls and unfinished sites included</li><li><b>Heroes, Units, Builders and turrets</b></li><li><b>Monsters</b>: they fight back, then go home and heal if led too far</li><li><b>The Core</b>: Builders can repair it, but losing it loses the match</li></ul></div><div class="box no"><h4>Can’t be hurt</h4><ul><li><b>Your own side.</b> There’s no friendly fire</li><li><b>Resource patches, forests and rocks</b></li><li><b>Wreckage and items on the ground</b></li><li><b>Traps</b>: enemies can’t even see them</li><li><b>Belts, by bursts and flying shots</b>, which pass over them. Aimed attacks and area abilities do hit them</li></ul></div></div>
<h3>What changes the damage</h3>
<ul><li>Hero abilities do half damage to buildings, and a little over half to Units.</li><li>Two fighters who kill each other at the same moment both die. Two Cores falling together is a draw.</li><li>Towers only shoot Units and heroes, monsters that were just hit, and waves.</li></ul>
<h3>When a building is destroyed</h3>
<p>Its items fall on the ground, where a hero can pick them up. It leaves Wreckage, which its team can repair for half the price (a quarter with Salvage crews). The Core leaves none.</p>

<h2 id="rules">The rules that matter most</h2>
<div class="wide"><table>${th('What','Gold','XP')}
<tr><th>Just playing</th><td>${T.income.passive} a second</td><td>None</td></tr>
<tr><th>Gold Mine, every 5 seconds</th><td>5 to the owner, half to each teammate</td><td>10, split</td></tr>
<tr><th>Each item a machine makes</th><td>None</td><td>5, split</td></tr>
<tr><th>A kill</th><td>Split</td><td>Split</td></tr>
<tr><th>Hitting without killing, or moving items</th><td>None</td><td>None</td></tr></table></div>
<p><b>The split:</b> whoever earned it keeps half. The other half is shared evenly over the team, including them.</p>
<div class="two"><div class="box"><h4>Building</h4><ul><li>Only near your Core, a Storage, or the contested patches in the middle</li><li>Only on free ground your team can see right now</li><li>Builders do the work. With none, your hero does</li></ul></div><div class="box"><h4>Removing</h4><ul><li>Gives back half of what was last paid</li><li>Not for 10 seconds after it’s hit, so kills can’t be denied</li><li>Its items go into your inventory, which holds 20. If they don’t fit, you can’t remove it</li><li>Click any of your team’s buildings to see inside it, and drag items between it and your inventory. Your hero carries them</li></ul></div><div class="box"><h4>Fog of war</h4><ul><li>You see only near your own things. AI has the same limit</li><li>Enemy buildings stay on your map as you last saw them</li><li>Everyone’s hero, level and talents are public</li></ul></div><div class="box"><h4>Playing together</h4><ul><li>You can give teammates gold, but a fifth is lost</li><li>AI takes over 10 seconds after someone drops out, and hands back when they return</li><li>Difficulty changes an all-AI team’s income and attack timing</li></ul></div></div>

<h2 id="open">Open questions</h2>
<h3>For you</h3>
<ol class="q">
${qa(1,'Should more things be carried and set down like Walls?','Only Walls. The system works for anything we mark as carried.','Belts, or a small tower you could carry into a fight, are the obvious next ones.','Try Walls first.')}
</ol>
<h3>For you and Peter</h3>
<ol class="q" start="2">
<li><h4>What does a team do if nobody plays Engineer?</h4><p>An Engineer is meant to matter a lot. Without one, a team has its starting goods and what the big monster gives: enough for a few better Units, and siege parts for about two Trebuchets a monster. Choices include letting players pay extra gold for missing goods, having an AI do the basics, or leaving it as a risk you take.</p></li>
<li><h4>How far should a player get in the talent tree?</h4><p>14 points at most, against 34 for everything. That’s one full branch and a bit of another.</p></li>
<li><h4>Are these the right Units to need factory goods?</h4><p>Giants, Outriders, Shieldbearers, Catapults and Trebuchets do. Grunts, Archers, Healers and Builders don’t.</p></li>
<li><h4>Is it OK that making items pays no gold?</h4><p>It used to be about a fifth of an Engineer’s income in five-a-side AI matches, and nothing replaced it.</p></li>
<li><h4>Is the refund rule OK?</h4><p>Removing a building never gives back more than half of what was last paid, so a cheaply repaired one is worth little.</p></li>
<li><h4>Should every talent step be a choice of two?</h4><p>Four steps are single talents: Second wind and its equivalents, Underpass, Steelworks and Salvage crews.</p></li>
<li><h4>May either team build at the contested patches in the middle?</h4><p>Yes, for now.</p></li>
<li><h4>Should AI opponents play roles, as AI teammates do?</h4><p>It’s a lobby setting, off by default.</p></li>
<li><h4>Are fixed inputs and outputs on every machine OK?</h4><p>Yes, for now. It makes layouts a puzzle, and it’s more to think about.</p></li>
<li><h4>Is it OK that all the other XP numbers were multiplied by 5?</h4><p>It was done to match 10 XP a resource, and neither of you has confirmed it.</p></li>
</ol>
<h3>Left for the balance pass</h3>
<p>Two even teams can get stuck, since nothing but force ends a match. Some matches between AI teams were still going after 45 minutes.</p></main>`
