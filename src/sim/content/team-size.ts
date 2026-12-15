// What changes with the number of players, so that two have as good a chance as four.
// A team of four is the starting point: 1 means "as designed". All numbers are guesses. Only playtests can make this
// fair, by comparing how often each team size wins and adjusting the rows.
//
//   enemies         how many there are
//   enemyHealth     how much damage each one takes
//   respawnSeconds  losing one player of two hurts more than one of five, so small teams are back sooner
//
// It follows who is connected, so a team that loses a player isn't left facing enemies meant for more. Enemies already
// in the city stay as they are.

export const TEAM_SIZE = {
  1: { enemies: 0.4, enemyHealth: 0.8, respawnSeconds: 10 },
  2: { enemies: 0.6, enemyHealth: 0.9, respawnSeconds: 13 },
  3: { enemies: 0.8, enemyHealth: 1,   respawnSeconds: 16 },
  4: { enemies: 1,   enemyHealth: 1,   respawnSeconds: 20 },
  5: { enemies: 1.2, enemyHealth: 1.1, respawnSeconds: 24 },
} as const
