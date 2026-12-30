// The panels of a match: your Champion, abilities, what's selected, the commands, messages, and the end.

import { TICKS_PER_SECOND, type PlayerId } from '../sim/basics.ts'
import { ABILITIES, SLOTS, type Slot } from '../sim/content/abilities.ts'
import { countOf, GOODS, ITEMS, ITEM_NAMES, type Counts } from '../sim/content/items.ts'
import { bodyOf, buildingOf, kindOf, type BuildingKind } from '../sim/content/kinds.ts'
import { RELICS } from '../sim/content/relics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Order } from '../sim/orders.ts'
import type { Known } from '../sim/shared/known.ts'
import { addPrice, priced, repairPrice } from '../sim/shared/prices.ts'
import { waitOf } from '../sim/shared/relics.ts'
import type { Inside, Seen, View } from '../sim/view.ts'
import { offersFor, priceText, queueOf, recipeText, usedBy, type Offer } from './commands.ts'
import type { Controls, Mode } from './controls.ts'
import { createBags } from './bags.ts'
import { button, createPanel, el, find, type Child } from './dom.ts'
import { createTrainingStrip } from './training.ts'
import { TEAM_LOOK } from './look.ts'
import { carriedRow, relicAbout, relicKey, relicPicture, secondsLeft } from './relic-pictures.ts'
import type { Selection } from './selection.ts'
import { canShop, createShop } from './shop.ts'
import { createSides } from './sides.ts'
import { createTree } from './tree.ts'
import { waveNote, waveText } from './wave-marks.ts'

const inSeconds = (ticks: number): number => Math.ceil(ticks / TICKS_PER_SECOND)
const NOTE_MS = 4500

const listed = (counts: Counts): string =>
  ITEMS.filter((item) => counts[item]).map((item) => `${counts[item]} ${ITEM_NAMES[item]}`).join(', ')

function modeText(mode: Mode): string {
  if (!mode) return ''
  switch (mode.aim) {
    case 'attackMove': return 'Click where to attack. Right-click cancels'
    case 'cast': return 'Click where to aim. Right-click cancels'
    case 'rally': return 'Click where new Units should go'
    case 'put': return `Click a building that uses ${ITEM_NAMES[mode.item]}. They're marked green. Right-click puts it back`
    case 'remove': return 'Click or drag to remove. Right-click stops'
    case 'place': {
      const { name, line, makes, takes, item } = buildingOf(mode.placing.kind)
      if (item) return `Drag near your Champion to set ${name}s down · Right-click stops`
      if (line) return `Drag to lay ${name}s${mode.placing.kind === 'belt' ? ' · R turns' : ''} · Right-click stops`
      return `Click to place the ${name}${makes || takes ? ' · R turns' : ''} · Shift: several · Right-click cancels`
    }
  }
}

type Uses = {
  controls: Controls
  selection: Selection
  send(order: Order): void
  again(): void
  lobby(): void
  changed(): void
}

export function createHud({ controls, selection, send, again, lobby, changed }: Uses) {
  const healthBar = find('health-fill')
  const healthText = find('health-text')
  const carrying = find('carrying')
  find('champion').onmousedown = (event) => {
    event.preventDefault()
    controls.toggleMenu('items')
    changed()
  }
  const bigMonster = find('big-monster')
  const wave = find('wave')
  const boost = find('boost')
  const clock = find('clock')
  const modeLine = find('mode')
  const notes = find('notes')
  const over = find('over')
  const title = find('over-title')
  const table = find('over-table')
  const hostOnly = find('over-host')
  const wait = find('over-wait')
  const showStores = createPanel(find('stores'))
  const selectedBox = find('selected')
  const offersBox = find('offers')
  const showSelected = createPanel(selectedBox)
  const showCommands = createPanel(find('commands'))
  const showOffers = createPanel(offersBox)
  const monsterDue = bigMonster.querySelector('b')!
  const offerLine = el('div')
  offerLine.id = 'offer-about'
  const POINT_AT_ONE = 'Point at one to see what it does'
  let offerAbout = POINT_AT_ONE
  let offersFrom: string | null = null
  offersBox.addEventListener('mouseover', (event) => {
    const text = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-about]')?.dataset['about'] : undefined
    if (text === undefined) return
    offerAbout = text
    offerLine.textContent = text
  })
  const talents = find('talents')
  const tree = createTree(
    find('tree'),
    (talent) => send({ type: 'talent', talent }),
    () => {
      controls.toggleTree(false)
      changed()
    },
  )
  const shop = createShop(find('shop'), send, () => {
    controls.toggleShop(false)
    changed()
  })
  const relicsBox = find('relics')
  const showRelics = createPanel(relicsBox)
  const showTalentsButton = createPanel(talents)
  const bags = createBags({ controls, send, changed })
  const showTraining = createTrainingStrip(find('training'), (id) => {
    selection.set([id])
    changed()
  })
  const showSides = createSides(find('foes'), find('mates'), find('todo'), find('team-dots'), send)
  talents.onmousedown = (event) => {
    event.preventDefault()
    controls.toggleTree()
    changed()
  }

  const buttons = {} as Record<Slot, { button: HTMLButtonElement; name: HTMLElement; note: HTMLElement }>
  for (const slot of SLOTS) {
    const made = document.createElement('button')
    made.id = `ability-${slot}`
    const key = el('kbd', '', slot.toUpperCase())
    const name = el('b')
    const note = el('small')
    made.append(key, name, note)
    made.onclick = () => {
      controls.castButton(slot)
      made.blur()
    }
    find('abilities').append(made)
    buttons[slot] = { button: made, name, note }
  }
  find('again').onclick = again
  find('to-lobby').onclick = lobby

  let said: { text: string; bad: boolean; at: number }[] = []
  let before: View | null = null
  let shownResult: View['result'] = null

  const say = (text: string, bad = false): void => {
    said = [...said.filter((line) => line.text !== text), { text, bad, at: performance.now() }].slice(-2)
  }

  /** Everything here is either public or this Team's own. */
  function tellNews(view: View): void {
    for (const { text, bad } of view.told) say(text, bad)
    for (const event of view.events) {
      if (event.type !== 'alarm') continue
      const mate = event.owner !== null && event.owner !== view.you.player ? view.players.find((p) => p.id === event.owner) : null
      say(`${mate ? `${mate.name}'s` : 'Your'} ${kindOf(event.kind).name} is under attack`, true)
    }
    if (!before || before.tick > view.tick) return
    for (const player of view.players) {
      const old = before.players.find((p) => p.id === player.id)
      if (!old) continue
      const you = player.id === view.you.player
      const friend = player.team === view.you.team
      if (player.respawnAt !== null && old.respawnAt === null) {
        const back = inSeconds(player.respawnAt - view.tick)
        if (you) say(`Your Champion is down. Back in ${back}s`, true)
        else say(`${friend ? 'Teammate' : 'Enemy Champion'} down: ${player.name}`, friend)
      } else if (you && player.respawnAt === null && old.respawnAt !== null) {
        say('Your Champion is back')
      }
    }
    for (const team of [0, 1] as const)
      if (team !== view.you.team && view.teamLevels[team] > before.teamLevels[team]) say(`The other Team reached level ${view.teamLevels[team]}`, true)
    const coming = waveNote(before, view)
    if (coming) say(coming, true)
    const monster = view.bigMonster
    const was = before.bigMonster
    const warnAt = monster.backAt - TUNING.bigMonster.warning * TICKS_PER_SECOND
    if (!monster.here && before.tick < warnAt && view.tick >= warnAt) say('A big monster comes to the middle in 30 seconds')
    if (monster.here && !was.here) say('The big monster is here: gold, XP, goods and a damage boost for whoever kills it', true)
    if (monster.fallen > was.fallen && monster.lastKilledBy !== null) {
      if (monster.lastKilledBy === view.you.team) say('Big monster down! Gold, XP, goods, and 20% more damage for 75 seconds. For 60 of them, 30% more again to buildings')
      else say('The other Team killed the big monster: they hit harder for 75 seconds, and buildings most of all', true)
    }
  }

  function showEnd(view: View, host: boolean): void {
    over.hidden = view.result === null
    if (!view.result) {
      shownResult = null
      return
    }
    hostOnly.hidden = !host
    wait.hidden = host
    if (shownResult === view.result) return
    shownResult = view.result
    const { winner, players } = view.result
    title.textContent = winner === 'draw' ? 'A draw: both Cores fell at once' : winner === view.you.team ? 'You won!' : 'You lost'
    const headings = ['Player', 'Level', 'Kills', 'Deaths', 'Lost', 'Trained', 'Items made', 'Gold mined', 'Gold from fighting']
    const head = el('tr', '', ...headings.map((text) => el('th', '', text)))
    const rows = players.map((stats) => {
      const player = view.players.find((p) => p.id === stats.id)!
      const cells = [
        `${player.name}, ${kindOf(player.hero).name} (${TEAM_LOOK[player.team].name})`,
        player.level, stats.kills, stats.deaths, stats.lost, stats.trained, stats.made, stats.mined, stats.fought,
      ]
      return el('tr', '', ...cells.map((value) => el('td', '', String(value))))
    })
    table.replaceChildren(head, ...rows)
  }

  function stores({ view }: Known): void {
    const { you, base } = view
    // stone and planks always, and what's made of them once there's some
    const goods = GOODS.filter((good) => good === 'stone' || good === 'planks' || base[good] > 0)
    const full = you.population >= you.populationRoom
    showStores([you.gold, goods, base, you.population, you.populationRoom], () => {
      const amount = (icon: string, title: string, value: string, room: string | null, over: boolean): HTMLElement => {
        const made = el('span', over ? 'amount full' : 'amount', el('i', `icon ${icon}`), el('b', '', value), room ? el('span', 'room', room) : null)
        made.title = title
        return made
      }
      return [
        amount('gold', 'Your gold', String(you.gold), null, false),
        ...goods.map((good) => {
          const basic = good === 'stone' || good === 'planks'
          return amount(good, `The Team's ${ITEM_NAMES[good]}: ${base[good]}, with room for ${base.room}`, String(base[good]), basic ? `/${base.room}` : null, base[good] >= base.room)
        }),
        amount('pop', 'Your population, and room for it', `${you.population}/${you.populationRoom}`, null, full),
      ]
    })
    showTalentsButton([you.points], () => [you.points ? `${you.points} point${you.points > 1 ? 's' : ''} ` : 'Talents ', el('kbd', '', 'Tab')])
    talents.classList.toggle('points', you.points > 0)
  }

  function selected(known: Known): void {
    const { view, me } = known
    const wrecks = view.wrecks.filter((wreck) => selection.has(wreck.id))
    const chosen = view.entities.filter((entity) => selection.has(entity.id))
    // your Champion is in the dock already
    const nothingMore = wrecks.length === 0 && (chosen.length === 0 || (chosen.length === 1 && chosen[0]!.id === view.you.champion))
    selectedBox.hidden = nothingMore
    offersBox.classList.toggle('beside', !nothingMore)
    selectedBox.classList.toggle('open', controls.opened() !== null)
    if (selectedBox.hidden) return
    if (wrecks.length) {
      const ours = wrecks.filter((wreck) => wreck.team === view.you.team)
      showSelected([wrecks, me.picks], (): Child[] => {
        const name = wrecks.length === 1 ? `Wreckage: ${buildingOf(wrecks[0]!.kind).name}` : `${wrecks.length} pieces of Wreckage`
        const lines: Child[] = [el('h4', '', name)]
        if (ours.length === 0) return lines
        const total = priced({ gold: 0 })
        for (const { kind } of ours) addPrice(total, repairPrice(me.picks, kind))
        const targets = ours.map((wreck) => wreck.id)
        lines.push(button('repair', () => send({ type: 'repair', targets }), el('b', '', 'Repair '), priceText(total)))
        return lines
      })
      return
    }
    const tick = Math.floor(view.tick / TICKS_PER_SECOND)
    const locked = chosen.some((entity) => entity.inside?.lockedUntil)
    showSelected([chosen.map((e) => [e.id, e.health, e.maxHealth, e.built, e.inside, e.gear, e.relics]), view.you.player, locked ? tick : 0, bags.dragging(), chosen.length === 1 && controls.opened() ? view.base : null], (): Child[] => {
      if (chosen.length > 1) {
        const counts = new Map<string, number>()
        for (const { kind } of chosen) counts.set(kindOf(kind).name, (counts.get(kindOf(kind).name) ?? 0) + 1)
        return [el('h4', '', `${chosen.length} selected`), el('small', '', [...counts].map(([name, n]) => (n > 1 ? `${n} ${name}s` : name)).join(', '))]
      }
      const entity = chosen[0]!
      const stats = kindOf(entity.kind)
      const owner = view.players.find((player) => player.id === entity.owner)
      const mine = entity.owner === view.you.player
      const whose = mine || !owner ? (entity.team !== null && entity.team !== view.you.team ? 'Enemy ' : '') : `${owner.name}'s `
      const heading = el('h4', '', `${whose}${stats.name}`)
      heading.title = stats.about ?? ''
      const lines: Child[] = [heading]
      const carried = carriedRow(entity)
      if (carried) lines.push(carried)
      lines.push(el('small', '', entity.team === null ? `Health ${entity.health}%` : `Health ${entity.health} / ${entity.maxHealth}`))
      if (entity.built !== undefined && entity.built < 1) {
        lines.push(el('small', '', `Being built: ${Math.round(entity.built * 100)}%. Right-click it with your Champion to help`))
        return lines
      }
      const recipe = stats.shape === 'building' && entity.team === view.you.team ? recipeText(entity.kind as BuildingKind) : null
      if (recipe) lines.push(el('small', 'recipe', recipe))
      if (entity.inside && stats.shape === 'building' && stats.trains) lines.push(...queue(entity, entity.inside.jobs, view))
      lines.push(...bags.contents(entity, known))
      const until = entity.inside?.lockedUntil
      if (until && mine) lines.push(el('small', 'warn', `Under attack: can't be removed for ${inSeconds(until - view.tick)}s`))
      return lines
    })
  }

  /** What it trains and what waits. Yours have a cross, which cancels the last of them. */
  function queue(at: Seen, jobs: Inside['jobs'], { you, players }: View): Child[] {
    if (jobs.length === 0) return at.kind === 'core' ? [el('small', '', 'Trains one of each kind of Unit at a time: V')] : []
    const { training, waiting } = queueOf(jobs)
    const job = (by: PlayerId, id: number, text: string): HTMLElement => {
      if (by !== you.player) {
        const theirs = el('span', 'job', `${players.find((player) => player.id === by)?.name}: ${text}`)
        theirs.title = theirs.textContent
        return theirs
      }
      const made = button('job', () => send({ type: 'untrain', from: at.id, job: id }), `${text} ✕`)
      made.title = 'Cancel, and get back what it cost'
      return made
    }
    const row = (title: string, made: HTMLElement[]): Child => made.length > 0 && el('div', 'jobs', el('small', '', title), ...made)
    return [
      row('Training', training.map(({ kind, by, id, left }) => job(by, id, `${bodyOf(kind).name} ${left}s`))),
      row('Waiting', waiting.map(({ kind, by, ids }) => job(by, ids.at(-1)!, ids.length > 1 ? `${ids.length} ${bodyOf(kind).name}s` : bodyOf(kind).name))),
    ]
  }

  function commands(known: Known): void {
    const menu = controls.menu()
    const mode = controls.mode()
    const offers = offersFor(known).filter((offer) => offer.menu === menu && !offer.locked)
    const buys = canShop(known)
    showCommands([menu, mode?.aim, controls.shopOpen(), buys], () => {
      const command = (key: string, short: string, full: string, on: boolean, act: () => void, can = false): HTMLElement => {
        const made = button(`command${on ? ' on' : ''}${can ? ' can' : ''}`, () => {
          act()
          changed()
        }, el('kbd', '', key.toUpperCase()), el('b', '', short))
        made.title = `${full} (${key.toUpperCase()})`
        return made
      }
      return [
        command('0', 'Shop', buys ? 'Sword, armor and Relics. You can buy something now' : 'Sword, armor and Relics', controls.shopOpen(), () => controls.toggleShop(), buys),
        command('b', 'Build', 'Build', menu === 'build', () => controls.toggleMenu('build')),
        command('d', 'Factory', 'Belts and machines', menu === 'factory', () => controls.toggleMenu('factory')),
        command('v', 'Army', 'Train Units', menu === 'army', () => controls.toggleMenu('army')),
        command('i', 'Items', 'What you carry, and Walls', menu === 'items', () => controls.toggleMenu('items')),
        command('a', 'Attack', 'Attack-move', mode?.aim === 'attackMove', () => controls.startAttackMove()),
        command('y', 'Rally', 'Rally point for new Units', mode?.aim === 'rally', () => controls.startRally()),
        command('x', 'Remove', 'Remove your buildings', mode?.aim === 'remove', () => controls.startRemove()),
      ]
    })
    offersBox.hidden = menu === null || menu === 'items'
    if (offersFrom !== menu) {
      offersFrom = menu
      offerAbout = POINT_AT_ONE
    }
    offerLine.textContent = offerAbout
    showOffers([menu, offers], () => {
      const offered = (offer: Offer): HTMLElement => {
        const price = el('span', 'price')
        for (const part of ['gold', ...GOODS] as const) if (offer.price[part]) price.append(el('i', `icon ${part}`), String(offer.price[part]))
        const made = button(`offer${offer.short ? ' off' : ''}`, (event) => {
          if (offer.menu === 'army') controls.train(offer.kind, event.shiftKey)
          else controls.startPlace(offer.kind)
          changed()
        }, el('kbd', '', offer.key.toUpperCase()), el('span', '', offer.name), price)
        const recipe = offer.menu === 'army' ? null : recipeText(offer.kind)
        const item = offer.menu === 'army' ? undefined : buildingOf(offer.kind).makes?.item
        const next = item ? usedBy(item) : []
        const chain = recipe ? `${recipe}${next.length ? `, for: ${next.join(', ')}` : ''}. ` : ''
        made.dataset['about'] = `${chain}${kindOf(offer.kind).about ?? ''} Costs ${priceText(offer.price)}.${offer.short ? ` ${offer.short}.` : ''}`.trim()
        made.dataset['kind'] = offer.kind
        return made
      }
      return menu ? [offerLine, ...offers.map(offered)] : []
    })
  }

  /** What you hold, and its keys. */
  function relics({ view, me, champion }: Known): void {
    const { you, tick } = view
    relicsBox.hidden = you.relics.length === 0
    const mode = controls.mode()
    const aiming = mode?.aim === 'cast' ? mode.by : null
    showRelics([you.relics, me.picks, champion === null, aiming, you.relics.map(({ relic }) => secondsLeft(you.relicReady[relic], tick))], () => you.relics.map(({ relic }) => {
      const { name, ability } = RELICS[relic]
      const about = `${name}: ${relicAbout(relic)}.`
      if (!ability) {
        const made = el('span', 'relic')
        made.append(relicPicture(relic))
        made.title = about
        return made
      }
      const left = secondsLeft(you.relicReady[relic], tick)
      const made = button(`relic${left || !champion ? ' off' : ''}${aiming === relic ? ' aiming' : ''}`, () => {
        controls.castButton(relic)
        changed()
      }, el('kbd', '', relicKey(relic)), left ? el('small', '', String(left)) : null)
      made.prepend(relicPicture(relic))
      made.title = `${about} Every ${Math.round(waitOf(ability, me.picks, you.relics))}s (${relicKey(relic)})`
      made.dataset['relic'] = relic
      return made
    }))
  }

  return {
    say,
    /** Buys with a number while the tree is open. */
    buy(known: Known, choice: number): void {
      tree.buy(known, choice)
    },
    /** After a click or a key, which changes panels before any View does. */
    refresh(known: Known | null): void {
      if (!known) {
        tree.show(null, false)
        shop.show(null, false)
        return
      }
      commands(known)
      relics(known)
      selected(known)
      bags.bag(known)
      tree.show(known, controls.treeOpen())
      shop.show(known, controls.shopOpen())
    },
    /** For each new View. */
    update(known: Known | null, host: boolean): void {
      if (!known) {
        over.hidden = true
        bags.bag(null)
        said = []
        before = null
        tree.show(null, false)
        shop.show(null, false)
        tree.reset()
        return
      }
      const { view } = known
      if (before !== view) tellNews(view)
      before = view
      showEnd(view, host)

      const total = Math.floor(view.tick / TICKS_PER_SECOND)
      clock.textContent = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`

      const { champion } = known
      const monster = view.bigMonster
      const due = Math.max(0, inSeconds(monster.backAt - view.tick))
      monsterDue.textContent = monster.here ? 'here' : `${Math.floor(due / 60)}:${String(due % 60).padStart(2, '0')}`
      bigMonster.title = monster.here ? 'The big monster is in the middle now' : 'Until the big monster comes'
      wave.textContent = waveText(view)
      const { trophy, buff, breaking } = TUNING.bigMonster
      const times = (1 + trophy.damage * view.base.trophies) * (view.base.buffUntil ? buff.times : 1)
      const broken = view.base.breakingUntil ? times * breaking.times : 0
      boost.textContent = times > 1 ? `+${Math.round((times - 1) * 100)}%${broken ? `, buildings +${Math.round((broken - 1) * 100)}%` : ''}` : ''
      boost.title = broken
        ? `More damage, from Trophies and the big monster. Against buildings for ${inSeconds(view.base.breakingUntil - view.tick)}s more`
        : 'More damage, from Trophies and the big monster'
      const back = known.me.respawnAt
      healthBar.style.width = champion ? `${(champion.health / champion.maxHealth) * 100}%` : '0'
      healthText.textContent = champion
        ? `${champion.health} / ${champion.maxHealth}`
        : `Back in ${back === null ? 0 : Math.max(0, inSeconds(back - view.tick))}s`
      const { inventory } = view.you
      carrying.replaceChildren(el('span', 'word', 'Carrying '), `${countOf(inventory)}/${TUNING.inventory.holds}`)
      carrying.title = `${listed(inventory) || 'Nothing carried'}. Click to see it (I)`
      carrying.classList.toggle('full', countOf(inventory) >= TUNING.inventory.holds)

      for (const slot of SLOTS) {
        const { button: made, name, note } = buttons[slot]
        const ability = view.you.abilities[slot]
        const left = view.you.ready[slot] - view.tick
        name.textContent = ability ? ABILITIES[ability].name : '–'
        note.textContent = ability && left > 0 ? String(inSeconds(left)) : ''
        made.classList.toggle('off', !ability || left > 0 || !champion)
        const wait = ability && waitOf(ability, known.me.picks, view.you.relics)
        made.title = ability ? `${ABILITIES[ability].name}: ${ABILITIES[ability].about}. Every ${Math.round(wait! * 10) / 10}s.` : 'A Hero talent gives it (Tab)'
      }

      stores(known)
      showTraining(view)
      selected(known)
      bags.bag(known)
      commands(known)
      relics(known)
      showSides(known)
      tree.show(known, controls.treeOpen() && !view.result)
      shop.show(known, controls.shopOpen() && !view.result)
    },
    /** Every frame: what changes between Views. */
    tick(now: number): void {
      const mode = controls.mode()
      document.body.classList.toggle('placing', mode?.aim === 'place' || mode?.aim === 'remove')
      const text = modeText(mode)
      if (modeLine.textContent !== text) modeLine.textContent = text
      for (const slot of SLOTS) buttons[slot].button.classList.toggle('aiming', mode?.aim === 'cast' && mode.by === slot)

      said = said.filter((line) => now - line.at < NOTE_MS)
      const lines = said.map((line) => line.text)
      if (notes.dataset['shown'] === lines.join('\n')) return
      notes.dataset['shown'] = lines.join('\n')
      notes.replaceChildren(...said.map(({ text: words, bad }) => el('div', bad ? 'bad' : '', words)))
    },
  }
}
