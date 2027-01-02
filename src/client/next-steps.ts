// What to do next: up to three things, in the order they matter, for a picture above the minimap that does it when clicked.

import { countOf } from '../sim/content/items.ts'
import { kindOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Known } from '../sim/shared/known.ts'
import { hasChampion, mayDo, trains } from '../sim/shared/roles.ts'
import { stepsIn } from '../sim/shared/talents.ts'
import { TICKS_PER_SECOND } from '../sim/basics.ts'
import type { Sign } from './talent-icons.ts'

export type Step = {
  what: string
  how: string
  bad?: true
  /** What it shows, and does when clicked: a building is placed and a Unit trained. */
  do: { place: BuildingKind } | { train: BodyKind } | { open: 'factory' | 'items' | 'champion'; sign: Sign }
}

export function nextSteps({ view, me, buildings, champion, builders, training }: Known): Step[] {
  const { you, base } = view
  const seconds = Math.floor(view.tick / TICKS_PER_SECOND)
  const steps: Step[] = []
  const ours = buildings.filter((it) => it.team === you.team)
  const has = (kind: BuildingKind): boolean => ours.some((it) => it.kind === kind)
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
  if (builds && !has('goldMine')) steps.push({ what: 'Build a Gold Mine', how: 'Click here or press G, then click a gold vein near your Core', do: { place: 'goldMine' } })
  else if (leads && army < 3 && seconds < 400) steps.push({ what: 'Train Grunts at your Core', how: 'Click here, or V then Z. It trains one of each kind at a time', do: { train: 'grunt' } })
  else if (leads && army < 5 && seconds < 400) steps.push({ what: 'Train Grunts', how: 'Click here, or V then Z a few times. Shift trains five', do: { train: 'grunt' } })

  if (builds && stepsIn(me.picks, 'engineer') > 0) {
    if (!has('quarry') && !has('lumberCamp')) steps.push({ what: 'Start a factory line', how: 'U: a Quarry on rock. N: a Masonry close by', do: { place: 'quarry' } })
    else if (!has('belt')) steps.push({ what: 'Connect it with Belts', how: 'Press D, then C, and drag from the Quarry to the Masonry, then from there to your Core', do: { place: 'belt' } })
    else if (!has('lumberCamp') && seconds < 600) steps.push({ what: 'Add planks', how: 'M: a Lumber Camp beside a forest. J: a Sawmill', do: { place: 'lumberCamp' } })
    else if (!has('smelter')) steps.push({ what: 'Start on iron', how: 'An Iron Mine and a Coal Pit, both into a Smelter', do: { place: 'smelter' } })
    else if (!has('weaponsmith') && !has('gearworks') && !has('shellworks') && !has('steelworks'))
      steps.push({ what: 'Make something of your iron', how: 'A Weaponsmith for the army, a Shellworks for Cannon Towers, or a Gearworks. Split your coal to it too', do: { open: 'factory', sign: 'gear' } })
  }
  if (!builds) return steps.slice(0, 3)
  if (stepsIn(me.picks, 'engineer') > 0 && !has('miniCore') && has('quarry'))
    steps.push({ what: 'Build a Mini-Core', how: 'Click here or press K. It trains, stores and lets you build further out, and a Champion can come back there', do: { place: 'miniCore' } })
  if (you.population >= you.populationRoom - 1) steps.push({ what: "You're out of room", how: 'H: a House adds 4 population', do: { place: 'house' } })
  if (base.stone >= base.room || base.planks >= base.room) steps.push({ what: 'Team storage is full', how: 'Spend stone and planks, or build a Mini-Core', do: { place: 'miniCore' } })
  return steps.slice(0, 3)
}
