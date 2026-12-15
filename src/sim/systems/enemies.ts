// Enemies. Their design gets its own round in PASS 5; this fixes only how they connect to everything else.

import type { EntityId, Vec3 } from '../basics.ts'
import { ENEMIES, type EnemyKind } from '../content/index.ts'
import { forTeamSize, newId, type Enemy, type World } from '../world.ts'

export function spawnEnemies(_world: World): void {
  // PASS 5: place stationary groups at city.enemySpawns, forTeamSize(world).enemies times as many
}

/** Every enemy is created here, so that smaller teams meet weaker ones. */
export function addEnemy(world: World, enemy: EnemyKind, position: Vec3): Enemy {
  const it: Enemy = { kind: 'enemy', id: newId<EntityId>(world), position, enemy, hp: ENEMIES[enemy].hp * forTeamSize(world).enemyHealth, target: null }
  world.entities.set(it.id, it)
  return it
}

export function tickEnemies(_world: World): void {
  // PASS 5:
  // pressure: send hunters after the team so it has to keep moving, forTeamSize(world).enemies times as many
  // for each enemy:
  //   look: choose a target it has line of sight to, or go towards the loudest recent 'noise'
  //   move: findPath, then moveBody
  //   attack: if in range, shoot(...) from combat.ts with side 'enemy', or hit(...) for a melee attack
}

export function damageEnemy(world: World, enemy: Enemy, amount: number): void {
  enemy.hp -= amount
  if (enemy.hp <= 0) world.entities.delete(enemy.id) // PASS 5: maybe drop loot
}
