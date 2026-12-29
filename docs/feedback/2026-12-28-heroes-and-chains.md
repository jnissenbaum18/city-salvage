# Heroes and longer chains (28 Dec 2026)

> **Newer: [the evening update](2026-12-28-evening-update-for-peter.md),** which has the open questions. Since this note, logs burn too, there's a [Trebuchet](2026-12-28-siege-and-walls.md), and James agreed that two teammates may pick the same hero.

*Written by Claude for James and Peter. It follows the [discussion of 28 Dec](2026-12-28-james-discussion-for-peter.md).*

James's two biggest complaints were that every Champion was the same, and that the factory had too little to build. Both are addressed on the branch `heroes-and-chains`. Nothing here is balanced, and nobody has played it in a real match.

## Heroes

You pick one in the lobby. The Host picks for AI seats, or leaves it to chance.

| Hero | What it's for | Q | W | E (one of) | R (one of) |
|---|---|---|---|---|---|
| **Captain** | All-rounder, as before | Bolt | Slam | Dash, War cry | Meteor, Rage |
| **Bulwark** | Tank, close up | Charge | Brace | Challenge, Hurl shield | Bastion, Avalanche |
| **Longshot** | Very long range, fragile | Piercing shot | Snare | Vault, Quickstep | Barrage, Deadeye |
| **Mender** | Heals friends and Units | Mending bolt | Mire | Quicken, Lifeline | Sanctuary, Second dawn |
| **Tinker** | Turrets, repairs, faster factories | Turret | Repair pulse | Overclock, Shock mine | Mortar, Magnetic storm |

Each has its own stats and its own Hero Branch, with the same six Steps and costs as before. Army and Engineer are the same for everyone.

## Chains

Every map now has iron and coal, at home and further out.

```
ore            → Smelter      → iron
iron + coal    → Steelworks   → steel          (was stone + planks)
iron           → Gearworks    → gears
iron + planks  → Weaponsmith  → weapons
steel + planks → Armorer      → 2 armor plates
gears + planks → Siege Works  → siege parts
iron + coal    → Shellworks   → 2 shells
```

**Every one of these also burns coal.** One lasts 2 cycles in a Smelter and 4 in the rest. With none, it stops. Cutting the coal line stops a factory.

| Made good | What it's for |
|---|---|
| Weapons | Giants (3), Outriders (2), level 3 and 4 weapons |
| Armor plates | Shieldbearers (2), level 3 and 4 armor |
| Siege parts | Catapults (3) |
| Iron | Level 2 to 3 Gear, Cannon Towers |
| Steel | Armor plates, level 4 Gear |
| Shells | The new **Cannon Tower**, one a shot |

Grunts, Archers, Healers and Builders need none of them. Belts and machines have their own menu, on **D**.

## Who decided what

| What | Who |
|---|---|
| The four new heroes, and what made goods are for | James, from Claude's proposals |
| Iron, coal, and coal as fuel | James, from Claude's proposals |
| Each hero has its own kit and tree | **Claude's default.** James was asked and left it blank |
| Every ability, talent, stat, recipe, price and time | **Claude's numbers,** to be tuned later |
| Two people on a Team may pick the same hero | **Claude's default** |
| A Team starts with 8 weapons, 6 plates and 6 siege parts for one Player, and the big monster gives some | **Claude's.** Without it, Army talents would do nothing until a factory runs |
| The Steelworks talent swapped places with Salvage crews, so that armor plates aren't at the very end. The Branch still costs 11 | **Claude's** |

## Questions for Peter

1. **Units need factory goods now** (your question 6 of 23 Dec). Is this the right four?
2. Should two people on a Team be able to pick the same hero?
3. Is coal as fuel too much to manage in a 15 to 20 minute match?
