# The Suit

Every Ground Player wears an advanced space Suit, all match long. It replaces the old Armor Vest. A bare Suit does nothing; its four Upgrade Slots are where a player grows stronger, with Suit Upgrades Fabricated at the Truck after the matching Research.

## How it works today

- The Suit isn't an item. It can't be dropped, traded, stored or lost. Players start and respawn wearing one.
- It has four Upgrade Slots: **plate**, **servos**, **sensors** and **life support**. Each takes one Suit Upgrade.
- Suit Upgrades are ordinary items until fitted: they sit in backpacks and the Truck Inventory, and can be picked up from the ground or a Corpse.
- Fitting one takes it from your backpack. If the slot was already filled, the old one goes back into your backpack.
- Taking one out needs room in your backpack for it. Taking out Servos also shrinks the backpack, so everything you carry must still fit the smaller one.
- Gun Upgrades only fit guns, and Suit Upgrades only fit the Suit. Trying the wrong one says so.
- **Going Downed** changes nothing: a revived player still has their Upgrades.
- **Dying:** you keep the Suit, but its Upgrades stay on your Corpse with everything else. You respawn in a bare Suit and have to recover your Corpse, or Fabricate new Upgrades.
- Damage the Suit stops counts for bullets, explosions and anything else that hurts a Ground Player. The Cab and the Rocket are safe as before.

## Suit Upgrades

From [items.ts](../../src/sim/content/items.ts) and [fabrication.ts](../../src/sim/content/fabrication.ts).

| Upgrade | Slot | What it does | Research | Cost to Fabricate |
|---|---|---|---|---|
| Light Plating | plate | Stops 15% of damage | Suit Plating I | 20 Metal Ingots |
| Heavy Plating | plate | Stops 30% of damage | Suit Plating II | 40 Metal Ingots, 8 Rare Metals |
| Servos | servos | Backpack holds 50% more; walking 10% faster | Suit Servos | 30 Metal Ingots, 5 Rare Metals |
| Sensors | sensors | Vision Radius 25% larger | Suit Sensors | 25 Metal Ingots, 5 Rare Metals |
| Life Support | life support | Heals 2 health a second once nothing has hurt you for 5 seconds | Field Medicine | 30 Metal Ingots, 5 Rare Metals |

Heavy Plating can also turn up at rare loot spots. The Suit never stops more than 90% of damage.

Exosuit Research gives every player 50% more health (150 instead of 100); it isn't a Suit Upgrade, so it is never lost.

## Not built yet

- Suit roles from the friend's notes (combat Suit, gathering Suit and so on) are not decided, so there is one kind of Suit.
- No screens yet: fitting Upgrades has commands but no menu until pass 6.

## Where it lives

- The Suit and its Upgrades: [items.ts](../../src/sim/content/items.ts).
- What fitted Upgrades do: `suitStats` in [gear.ts](../../src/sim/systems/gear.ts), used by [players.ts](../../src/sim/systems/players.ts) (damage, healing, walking, death), [items.ts](../../src/sim/systems/items.ts) (backpack size) and [vision.ts](../../src/sim/systems/vision.ts).
- Scenarios: "the Suit's Upgrades stop damage, carry more and heal, and stay on the Corpse when you die" in [match.ts](../../scenarios/match.ts).
