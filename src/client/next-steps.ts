// What to do next: up to three things, in the order they matter, for a picture above the minimap that does it when clicked.

import { countOf } from '../sim/content/items.ts'
import { kindOf, type BodyKind, type BuildingKind, type Product } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { hasChampion, mayDo, trains } from '../sim/shared/roles.ts'
import { whyLocked, whyNotMake } from '../sim/shared/talents.ts'
import { TICKS_PER_SECOND } from '../sim/basics.ts'
import type { Sign } from './talent-icons.ts'

export type Step = {
  what: string
  how: string
  bad?: true
  /** What it shows, and does when clicked: a building is placed and a Unit trained. */
  do: { place: BuildingKind; set?: Product } | { train: BodyKind } | { open: 'factory' | 'items' | 'champion'; sign: Sign }
}

export function nextSteps({ view, me, buildings, champion, builders, training }: Known): Step[] {
  const { you, base } = view
  const seconds = Math.floor(view.tick / TICKS_PER_SECOND)
  const steps: Step[] = []
  const ours = buildings.filter((it) => it.team === you.team)
  const has = (kind: BuildingKind): boolean => ours.some((it) => it.kind === kind)
  const makes = (made: Product): boolean => ours.some((it) => it.set === made)
  const army = view.entities.filter((e) => {
    const stats = kindOf(e.kind)
    return e.owner === you.player && stats.shape === 'body' && stats.role === 'army'
  }).length

  const [builds, leads] = [mayDo(me.role, 'build'), trains(me.role, 'grunt')]
  if (countOf(you.inventory) >= TUNING.inventory.holds)
    steps.push({ what: 'Your Backpack is full', how: 'Right-click your Core, a Mini-Core or a machine that uses what you carry', bad: true, do: { open: 'items', sign: 'bag' } })
  if (champion && champion.health < champion.maxHealth * 0.35)
    steps.push({ what: 'Your Champion is hurt', how: 'It heals quickly beside your Core', bad: true, do: { open: 'champion', sign: 'brokenHeart' } })

  if (!hasChampion(me.role) && builds && builders.length + training === 0)
    steps.push({ what: 'Train a Builder', how: 'Click here or press V. With none left, the next one is free', bad: true, do: { train: 'builder' } })
  if (builds && !makes('gold')) steps.push({ what: 'Collect gold', how: 'Click here or press G, then click beside a gold vein near your Core', do: { place: 'collector', set: 'gold' } })
  else if (leads && army < 3 && seconds < 400) steps.push({ what: 'Train Grunts at your Core', how: 'Click here, or V then Z. It trains one of each kind at a time', do: { train: 'grunt' } })
  else if (leads && army < 5 && seconds < 400) steps.push({ what: 'Train Grunts', how: 'Click here, or V then Z a few times. Shift trains five', do: { train: 'grunt' } })

  if (builds && !whyLocked(me.picks, 'refiner')) {
    if (!makes('rock') && !makes('wood')) steps.push({ what: 'Start a factory line', how: 'G: a Collector beside rock. N: a Refiner close by, set to stone', do: { place: 'collector', set: 'rock' } })
    else if (!has('refiner')) steps.push({ what: 'Refine what you collect', how: 'N: a Refiner. Then pick stone or planks for it', do: { place: 'refiner', set: makes('rock') ? 'stone' : 'planks' } })
    else if (!has('belt')) steps.push({ what: 'Connect it with Belts', how: 'Press D, then C, and drag from the Collector to the Refiner, then from there to your Core', do: { place: 'belt' } })
    else if (!makes('wood') && seconds < 600) steps.push({ what: 'Add planks', how: 'G: a Collector beside a forest. N: a Refiner, set to planks', do: { place: 'collector', set: 'wood' } })
    else if (!makes('iron') && !whyNotMake(me.picks, 'iron')) steps.push({ what: 'Start on iron', how: 'A Collector for iron ore and one for coal, both into a Refiner set to iron', do: { place: 'refiner', set: 'iron' } })
    else if (makes('iron') && !has('fabricator'))
      steps.push({ what: 'Make something of your iron', how: 'A Fabricator: weapons for the army, shells for Cannon Towers, or gears. Split your coal to it too', do: { place: 'fabricator' } })
  }
  if (!builds) return steps.slice(0, 3)
  if (!whyLocked(me.picks, 'miniCore') && !has('miniCore') && makes('rock'))
    steps.push({ what: 'Build a Mini-Core', how: 'Click here or press K. It trains, stores and lets you build further out, and a Champion can come back there', do: { place: 'miniCore' } })
  if (you.population >= you.populationRoom - 1) steps.push({ what: "You're out of room", how: 'H: a House adds 4 population', do: { place: 'house' } })
  if (base.stone >= base.room || base.planks >= base.room) steps.push({ what: 'Team storage is full', how: 'Spend stone and planks, or build a Mini-Core', do: { place: 'miniCore' } })
  return steps.slice(0, 3)
}
