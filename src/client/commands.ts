// The Build, Factory and Army menus, and their letters.

import type { PlayerId } from '../sim/basics.ts'
import { GOODS, isGood, ITEM_NAMES, type Item } from '../sim/content/items.ts'
import { bodyOf, BUILDING_KINDS, buildingOf, PRODUCTS, recipeFor, takesItem, type BodyKind, type BuildingKind, type Product, type Setup } from '../sim/content/kinds.ts'
import type { GearButton } from '../sim/content/gear.ts'
import type { Known } from '../sim/shared/known.ts'
import { priceOf, trainingPrice, whyShort, type Price } from '../sim/shared/prices.ts'
import type { Inside, Seen } from '../sim/view.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { mayDo, needsRoom, trains, type Role } from '../sim/shared/roles.ts'
import { whyLocked, whyUntrainable } from '../sim/shared/talents.ts'

export type MenuName = 'build' | 'factory' | 'army' | 'items'

/** `only` letters work just while their menu is open, because they mean something else the rest of the time. */
type Key<K> = { kind: K; key: string; only?: true }

export const BUILD_KEYS: readonly Key<BuildingKind>[] = [
  { kind: 'miniCore', key: 'k' },
  { kind: 'house', key: 'h' },
  { kind: 'forge', key: 'i', only: true },
  { kind: 'tower', key: 't' },
  { kind: 'ballistaTower', key: 's', only: true },
  { kind: 'cannonTower', key: 'n', only: true },
]

/** What moves items, then what collects, then what makes. */
export const FACTORY_KEYS: readonly Key<BuildingKind>[] = [
  { kind: 'belt', key: 'c' },
  { kind: 'splitter', key: 'v', only: true },
  { kind: 'underpass', key: 'p', only: true },
  { kind: 'collector', key: 'g' },
  { kind: 'refiner', key: 'n' },
  { kind: 'fabricator', key: 'f', only: true },
]

/** The bar of buildings, a part at a time: every building is in one, beside others of its menu. */
export const GROUPS = {
  machines: { menu: 'factory', name: 'Collect and make', kinds: ['collector', 'refiner', 'fabricator'] },
  belts: { menu: 'factory', name: 'Belts', kinds: ['belt', 'splitter', 'underpass'] },
  homes: { menu: 'build', name: 'Homes and army', kinds: ['house', 'miniCore', 'forge'] },
  towers: { menu: 'build', name: 'Towers', kinds: ['tower', 'ballistaTower', 'cannonTower'] },
} as const satisfies Record<string, { menu: MenuName; name: string; kinds: readonly BuildingKind[] }>
export type GroupId = keyof typeof GROUPS
export const GROUP_IDS = Object.keys(GROUPS) as GroupId[]
/** Where each menu opens. */
export const FIRST_GROUP = { build: 'homes', factory: 'machines' } as const satisfies Partial<Record<MenuName, GroupId>>

/** The letters that open them. */
export const MENU_KEYS: Readonly<Record<string, MenuName>> = { b: 'build', d: 'factory', v: 'army', i: 'items' }
/** Takes Walls in hand. */
export const WALL_KEY = 'l'

/** With Shift: the buttons of Gear. Q, W, E and R by themselves are the Champion's own. */
export const GEAR_KEYS: Readonly<Record<GearButton, 'q' | 'w' | 'e'>> = { jump: 'q' }

export const TRAIN_KEYS: readonly Key<BodyKind>[] = [
  { kind: 'grunt', key: 'z' },
  { kind: 'archer', key: 'b', only: true },
  { kind: 'giant', key: 'g', only: true },
  { kind: 'outrider', key: 'o', only: true },
  { kind: 'shieldbearer', key: 's', only: true },
  { kind: 'healer', key: 'h', only: true },
  { kind: 'catapult', key: 'c', only: true },
  { kind: 'trebuchet', key: 't', only: true },
  { kind: 'builder', key: 'd', only: true },
]

export type Offer =
  | { menu: 'build' | 'factory'; kind: BuildingKind; key: string; only: boolean; name: string; price: Price; locked: string | null; short: string | null }
  | { menu: 'army'; kind: BodyKind; key: string; only: boolean; name: string; price: Price; locked: string | null; short: string | null }

/** Only what's their Role's to build or train. */
export function offersFor(known: Known): Offer[] {
  const { picks, role } = known.me
  const { view } = known
  const offers: Offer[] = []
  const placed = [...BUILD_KEYS.map((it) => ({ ...it, menu: 'build' as const })), ...FACTORY_KEYS.map((it) => ({ ...it, menu: 'factory' as const }))]
  for (const { menu, kind, key, only } of placed) {
    if (!mayDo(role, 'build')) continue
    const price = priceOf(picks, kind)
    offers.push({
      menu, kind, key, only: only === true, name: buildingOf(kind).name, price,
      locked: whyLocked(picks, kind),
      short: whyShort(view.you.gold, view.base, price),
    })
  }
  for (const { kind, key, only } of TRAIN_KEYS) {
    if (!trains(role, kind)) continue
    const { name, population = 0 } = bodyOf(kind)
    const price = trainingPrice(role, picks, kind, view.you.upgrades, known.builders.length + known.training)
    offers.push({
      menu: 'army', kind, key, only: only === true, name, price,
      locked: whyUntrainable(picks, kind, role),
      short: whyShort(view.you.gold, view.base, price) ??
        (needsRoom(role, kind) && view.you.population + population > view.you.populationRoom ? 'No room: build a House, or raise your Team level' : null),
    })
  }
  return offers
}

export type Waiting = { kind: BodyKind; by: PlayerId; ids: number[] }

/** A queue as it's shown: what's training, then what waits, with several of a kind in a row as one. */
export function queueOf(jobs: Inside['jobs']): { training: Inside['jobs']; waiting: Waiting[] } {
  const waiting: Waiting[] = []
  for (const { id, kind, by, training } of jobs) {
    if (training) continue
    const last = waiting.at(-1)
    if (last?.kind === kind && last.by === by) last.ids.push(id)
    else waiting.push({ kind, by, ids: [id] })
  }
  return { training: jobs.filter((job) => job.training), waiting }
}

export function priceText(price: Price): string {
  const parts = GOODS.filter((good) => price[good]).map((good) => `${price[good]} ${ITEM_NAMES[good]}`)
  return (price.gold ? [`${price.gold} gold`, ...parts] : parts).join(', ')
}

export const productName = (made: Product): string => (made === 'gold' ? 'gold' : ITEM_NAMES[made])

/** How fast it's made, and what that burns: "Every 2.6s. Burns a coal every 4, or a log every 2". */
export function paceText(made: Product): string {
  const recipe = recipeFor(made)
  const { gold, seconds } = TUNING.income.mine
  if (!recipe) return `${gold} gold every ${seconds}s, and half for each teammate`
  return `Every ${recipe.seconds}s.${recipe.burns ? ` Burns a coal every ${recipe.burns}, or a log every ${recipe.burns / 2}` : ''}`
}

/** Whether it has an inside to open. Only your Team's buildings show theirs. */
export function holdsThings({ kind, inside, built }: Seen): boolean {
  if (!inside || (built ?? 1) < 1) return false
  const { takes, sets } = buildingOf(kind as BuildingKind)
  return kind === 'core' || kind === 'miniCore' || takes !== undefined || sets !== undefined
}

/** A building that was seen, for what it's set to. */
export const setupOf = ({ kind, set }: Pick<Seen, 'kind' | 'set'>): Setup => ({ kind: kind as BuildingKind, set })

/** Whether some may be put in there by hand. */
export const mayHandIn = (role: Role | null, it: Setup, item: Item): boolean =>
  mayDo(role, 'trade') && (((it.kind === 'core' || it.kind === 'miniCore') && isGood(item)) || takesItem(it, item))

/** Where an item goes next. */
export function usedBy(item: Item): string[] {
  const names = [
    ...PRODUCTS.filter((made) => recipeFor(made)?.from[item]).map(productName),
    ...BUILDING_KINDS.filter((kind) => buildingOf(kind).takes?.items.includes(item)).map((kind) => buildingOf(kind).name),
  ]
  return item === 'wood' || item === 'coal' ? [...names, 'the fire of any machine that works metal'] : names
}
