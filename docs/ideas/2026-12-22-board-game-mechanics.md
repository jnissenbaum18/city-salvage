# Board game mechanics and City Salvage

> **Parked, 26 Dec 2026: this is about the Truck game.** Kept as a record; don't build from it. The files it mentions are in the `truck-game-*` git tags. See [HANDOFF.md](../../HANDOFF.md) for the current game.

*Claude, 22 Dec 2026, for Peter. Suggestions only: nothing here is decided.*

All 178 mechanics from BoardGameGeek's list, sorted by whether they suit City Salvage. BoardGameGeek blocks automated reading, so the names come from [Board Game Design Lab's copy](https://boardgamedesignlab.com/mechanism-master-list/), which may miss recent additions. It splits one mechanic (Variable Phase Order) into two entries; that is fixed here. The links go to BoardGameGeek's definitions. I couldn't open those, so the definitions and the sorting rely on what I know of each mechanic.

| Group | How many |
|---|---|
| Worth adding | 5 |
| Already in a demo | 17 |
| In our design, not in a demo yet | 10 |
| Could fit later | 24 |
| Works in video games, but not for us | 54 |
| Tabletop only | 68 |

## Worth adding

Listed in the order I would try them.

| Mechanic | What it means | For | In City Salvage |
|---|---|---|---|
| [Drafting](https://boardgamegeek.com/boardgamemechanic/2984/drafting) | You're shown a few options, take one, and give up the rest | Team | After each Rocket stage, choose 1 of 3 upgrades. The other two are gone for that match |
| [Variable Setup](https://boardgamegeek.com/boardgamemechanic/2897/variable-setup) | The starting layout is different every game | Team | Only Wreckage and attacks vary now. Move the bosses, Stranded camps and start too |
| [Contracts](https://boardgamegeek.com/boardgamemechanic/2912/contracts) | You take on a specific job and get a reward for finishing it | Operator + Ground Players | Optional jobs with a reward, such as "clear the north camp within 3 minutes". The Operator picks which one the team takes |
| [Push Your Luck](https://boardgamegeek.com/boardgamemechanic/2661/push-your-luck) | Stop now and keep what you have, or go on for more and risk losing it | Soldier, Miner | The Soldier demo has the seed: you drop what you carry when you die. Make staying out longer pay more, at rising risk |
| [Network and Route Building](https://boardgamegeek.com/boardgamemechanic/2081/network-and-route-building) | You connect places into a chain or route, and the connections pay off | Operator | Drop-offs linked in a chain back to the Truck make hauling faster. A cut link is a problem to solve |

## Already in a demo

In the Operator demo, the Soldier demo or both.

| Mechanic | What it means | For | In City Salvage |
|---|---|---|---|
| [Action Queue](https://boardgamegeek.com/boardgamemechanic/2689/action-queue) | You line up several actions, and they're carried out in order | Operator | Queues for Units, Research and Modules, and orders lined up in a row |
| [Cooperative Game](https://boardgamegeek.com/boardgamemechanic/2023/cooperative-game) | All players win or lose together against the game | Team | The core of the game: one team against the city |
| [Delayed Purchase](https://boardgamegeek.com/boardgamemechanic/2901/delayed-purchase) | You pay now but get the thing later | Operator | You pay now and the building or Unit arrives later |
| [Events](https://boardgamegeek.com/boardgamemechanic/2850/events) | Things happen that no player chose, and everyone has to react | Team | Falling Wreckage, raids and drop pods |
| [Investment](https://boardgamegeek.com/boardgamemechanic/2910/investment) | You spend now to earn more later | Operator | Spend Ingots now on Research or a Drop-off to earn or do more later |
| [Line of Sight](https://boardgamegeek.com/boardgamemechanic/2975/line-sight) | You can only see or shoot what nothing is blocking | Team | The Scanner shows only what someone can see. The full design adds walls that block sight |
| [Moving Multiple Units](https://boardgamegeek.com/boardgamemechanic/2958/moving-multiple-units) | One order moves several pieces at once | Operator | Select a group and send it with one order |
| [Pick-up and Deliver](https://boardgamegeek.com/boardgamemechanic/2007/pick-and-deliver) | You collect something in one place and carry it to another | Miner, Robots, Soldier | Carrying Salvage home. This is the heart of the economy |
| [Race](https://boardgamegeek.com/boardgamemechanic/2876/race) | The first to reach the goal wins | Team | A race to finish the Rocket before the attacks get too strong |
| [Random Production](https://boardgamegeek.com/boardgamemechanic/2909/random-production) | Chance decides where or when new resources appear | Team | Falling Wreckage lands at random times and places |
| [Real-Time](https://boardgamegeek.com/boardgamemechanic/2831/real-time) | No turns: everyone acts at once while the clock runs | Team | Everything happens live |
| [Solo / Solitaire Game](https://boardgamegeek.com/boardgamemechanic/2819/solo-solitaire-game) | One person can play the whole game alone | Team | Both demos are for one player, with the computer in the other roles |
| [Tech Trees / Tech Tracks](https://boardgamegeek.com/boardgamemechanic/2849/tech-trees-tech-tracks) | You unlock improvements step by step, and each opens the way to the next | Operator | Research and building upgrades, in levels |
| [Three Dimensional Movement](https://boardgamegeek.com/boardgamemechanic/2944/three-dimensional-movement) | You move up and down as well as across | Soldier | The Soldier demo is in 3D and has a jetpack |
| [Tile Placement](https://boardgamegeek.com/boardgamemechanic/2002/tile-placement) | You place pieces on the map, and where they go matters | Operator | Placing Turrets, Walls and Drop-offs. Modules also fill limited slots on the Truck |
| [Variable Player Powers](https://boardgamegeek.com/boardgamemechanic/2015/variable-player-powers) | Each player has different abilities | Team | Operator, Soldier and Miner each do something different. More Suits are planned |
| [Worker Placement](https://boardgamegeek.com/boardgamemechanic/2082/worker-placement) | You have a few workers and choose which jobs they do | Operator | A loose match: you have few Robots and choose which jobs get them |

## In our design, not in a demo yet

Peter's or James's ideas, some still open.

| Mechanic | What it means | For | In City Salvage |
|---|---|---|---|
| [Communication Limits](https://boardgamegeek.com/boardgamemechanic/2041/card-drafting) | Rules limit how or when teammates can share information | Team | Pings, the Field Map and Silhouettes exist so the team can manage without voice chat |
| [Elapsed Real Time Ending](https://boardgamegeek.com/boardgamemechanic/2882/elapsed-real-time-ending) | The game ends when a set time runs out | Team | The sunrise deadline. Peter wants to try it first; it may be one game type |
| [Finale Ending](https://boardgamegeek.com/boardgamemechanic/2885/finale-ending) | Something triggers one last stretch of play before the game ends | Team | The Launch Countdown: one last stand before liftoff |
| [King of the Hill](https://boardgamegeek.com/boardgamemechanic/2886/king-hill) | You're rewarded for taking a spot and holding it | Soldier, Heavy | Take a landing site and hold it while it's mined |
| [Role Playing](https://boardgamegeek.com/boardgamemechanic/2028/role-playing) | You play a character who grows and improves | Team | Levels and Suit upgrades during a match, in the "power fantasy" style |
| [Roles with Asymmetric Information](https://boardgamegeek.com/boardgamemechanic/2892/roles-asymmetric-information) | Players on the same side know different things | Operator + Ground Players | The Operator sees the whole map; Ground Players see the fight up close |
| [Scenario / Mission / Campaign Game](https://boardgamegeek.com/boardgamemechanic/2822/scenario-mission-campaign-game) | You play set missions with their own goals or rules | Team | Different game modes, such as launching before a deadline or defeating the enemy |
| [Take That](https://boardgamegeek.com/boardgamemechanic/2686/take) | You directly hurt a rival's progress | Scout | Raiding enemy haulers and sabotage. Mostly for matches with other teams |
| [Team-Based Game](https://boardgamegeek.com/boardgamemechanic/2019/team-based-game) | Teams compete against each other | Team | Several teams on one map (player against player) |
| [Trading](https://boardgamegeek.com/boardgamemechanic/2008/trading) | Players swap things with each other | Ground Players | Teammates can hand Gear to each other, and it keeps its Upgrades |

## Could fit later

Good ideas that need something else first, such as more Suits or other teams.

| Mechanic | What it means | For | In City Salvage |
|---|---|---|---|
| [Advantage Token](https://boardgamegeek.com/boardgamemechanic/2847/advantage-token) | One player holds a small bonus until someone else takes it | Team | The team that reaches a fall first gets a short bonus. Only with several teams |
| [Alliances](https://boardgamegeek.com/boardgamemechanic/2916/alliances) | Players make deals to work together, and can break them | Team | Teams that agree to leave each other alone. Only with several teams |
| [Area Majority / Influence](https://boardgamegeek.com/boardgamemechanic/2080/area-majority-influence) | Whoever has the most presence in an area gets its reward | Engineer, Heavy | Whoever has the most people or field camps in a district gets its Wreckage. Suits several teams |
| [Catch the Leader](https://boardgamegeek.com/boardgamemechanic/2887/catch-leader) | The game makes things harder for whoever is ahead | Team | The strongest team draws more drop-pod machines. Only with several teams |
| [Critical Hits and Failures](https://boardgamegeek.com/boardgamemechanic/2854/critical-hits-and-failures) | Some hits do far more, or far less, than usual | Soldier | Weak spots on bosses, earned by aim rather than luck |
| [Deduction](https://boardgamegeek.com/boardgamemechanic/3002/deduction) | You work out something hidden from clues | Scout | Work out where a boss or Rocket Part is from clues found in the city |
| [End Game Bonuses](https://boardgamegeek.com/boardgamemechanic/2875/end-game-bonuses) | Extra points are given for goals when the game ends | Team | A score for optional goals after a launch, as a reason to play again |
| [Force Commitment](https://boardgamegeek.com/boardgamemechanic/2864/force-commitment) | You decide how much to send to one fight, and can't use it elsewhere | Team | Send people to a far fall site, or keep them home? Once out there, they're far from help |
| [Hidden Movement](https://boardgamegeek.com/boardgamemechanic/2967/hidden-movement) | Someone moves around unseen while others try to find them | Scout | Enemies, or the other team, leave traces you can track |
| [Hot Potato](https://boardgamegeek.com/boardgamemechanic/3000/hot-potato) | Holding a certain item is bad for you, so you want to be rid of it | Soldier, Miner | A Rocket Part that draws enemies to whoever carries it |
| [Increase Value of Unchosen Resources](https://boardgamegeek.com/boardgamemechanic/2914/increase-value-unchosen-resources) | Options nobody picks get better until someone wants them | Miner, Operator | Wreckage nobody has touched slowly gets richer, so far-off places become tempting |
| [Kill Steal](https://boardgamegeek.com/boardgamemechanic/2871/kill-steal) | Whoever lands the final hit gets the reward | Team | A twist for several teams: another team can grab the prize from your boss fight |
| [Legacy Game](https://boardgamegeek.com/boardgamemechanic/2824/legacy-game) | What happens in one game permanently changes the next | Team | Progress that carries over between matches. We've decided nothing does for now |
| [Map Addition](https://boardgamegeek.com/boardgamemechanic/2959/map-addition) | The map grows during the game | Team | A new district opens after a Rocket stage |
| [Map Deformation](https://boardgamegeek.com/boardgamemechanic/2961/map-deformation) | The map changes shape during the game | Team | Falling Wreckage blocks a street, or opens a new one |
| [Map Reduction](https://boardgamegeek.com/boardgamemechanic/2960/map-reduction) | The map shrinks during the game | Team | The safe part of the city shrinks toward the end |
| [Modular Board](https://boardgamegeek.com/boardgamemechanic/2011/modular-board) | The map is put together from pieces that can be rearranged | Team | Build the city from shuffled districts. A bigger job than moving the bosses |
| [Multiple Maps](https://boardgamegeek.com/boardgamemechanic/2965/multiple-maps) | The game takes place on more than one map | Team | Different planets with different rules. Peter's idea, after the base game works |
| [Once-Per-Game Abilities](https://boardgamegeek.com/boardgamemechanic/2846/once-game-abilities) | A powerful move you can use only once | Each Suit | One big move per match. Good drama, but wait until the Suits exist |
| [Secret Unit Deployment](https://boardgamegeek.com/boardgamemechanic/2016/secret-unit-deployment) | You place things that opponents can't see | Scout, Engineer | Hidden traps or decoy camps. Only with other teams |
| [Semi-Cooperative Game](https://boardgamegeek.com/boardgamemechanic/2820/semi-cooperative-game) | You work together, but each player also has goals of their own | Team | Teammates also have personal goals. Risky: it can split the team |
| [Sudden Death Ending](https://boardgamegeek.com/boardgamemechanic/2853/stat-check-resolution) | A certain event ends the game at once | Team | A second way for the match to end early, such as losing a key district |
| [Tug of War](https://boardgamegeek.com/boardgamemechanic/2888/tug-war) | Two sides pull a marker or front line back and forth | Team | A front line that shifts between two teams |
| [Voting](https://boardgamegeek.com/boardgamemechanic/2017/voting) | The group decides by vote | Team | Vote on the next upgrade or contract, if one player shouldn't decide |

## Works in video games, but not for us

With the reason.

| Mechanic | For | In City Salvage |
|---|---|---|
| [Action Points](https://boardgamegeek.com/boardgamemechanic/2001/action-points) | - | A budget of actions per turn. Attention already limits players in real time |
| [Action Timer](https://boardgamegeek.com/boardgamemechanic/2834/action-timer) | Operator | Time limits on choices. Would add stress to a support role |
| [Area Movement](https://boardgamegeek.com/boardgamemechanic/2046/area-movement) | - | The map is split into areas and you move from one to the next. We use free movement |
| [Auction/Bidding](https://boardgamegeek.com/boardgamemechanic/2012/auctionbidding) | - | Teams bidding against each other. Slows down live play |
| [Automatic Resource Growth](https://boardgamegeek.com/boardgamemechanic/2903/automatic-resource-growth) | Operator | Resources pile up without anyone working for them. We decided Salvage is never collected automatically |
| [Betting and Bluffing](https://boardgamegeek.com/boardgamemechanic/2014/betting-and-bluffing) | - | Needs opponents who read each other |
| [Bias](https://boardgamegeek.com/boardgamemechanic/2957/bias) | - | A rule for settling ties or slanted auctions. Nothing here to settle |
| [Bribery](https://boardgamegeek.com/boardgamemechanic/2913/bribery) | - | Paying other players for favors. Doesn't suit one team |
| [Card Drafting](https://boardgamegeek.com/boardgamemechanic/2041/card-drafting) | Team | The card version of drafting. We'd use choices of upgrades, not cards |
| [Chaining](https://boardgamegeek.com/boardgamemechanic/2956/chaining) | Operator | One action sets off the next. Fun, but hard to follow in real time |
| [Command Cards](https://boardgamegeek.com/boardgamemechanic/2841/command-cards) | Operator | Orders limited by the cards you hold. Makes the Operator less in control |
| [Commodity Speculation](https://boardgamegeek.com/boardgamemechanic/2013/commodity-speculation) | - | Buying and selling at changing prices. Another economy to learn |
| [Deck Construction](https://boardgamegeek.com/boardgamemechanic/3004/deck-construction) | Team | Building a deck before the match. Would need progress between matches |
| [Deck, Bag, and Pool Building](https://boardgamegeek.com/boardgamemechanic/2664/deck-bag-and-pool-building) | Team | Good for replay, but it's a card game at heart. 1-of-3 upgrades do the same job more simply |
| [Enclosure](https://boardgamegeek.com/boardgamemechanic/2043/enclosure) | Operator | Walling off areas for points. Walls already have a purpose |
| [Grid Coverage](https://boardgamegeek.com/boardgamemechanic/2978/grid-coverage) | Operator | Fitting Modules like puzzle pieces. The Truck's slots already cover this |
| [Grid Movement](https://boardgamegeek.com/boardgamemechanic/2676/grid-movement) | - | We use free movement |
| [Hexagon Grid](https://boardgamegeek.com/boardgamemechanic/2026/hexagon-grid) | - | We use free movement |
| [Hidden Roles](https://boardgamegeek.com/boardgamemechanic/2891/hidden-roles) | - | A secret traitor or role. Works against trusting the team |
| [Hidden Victory Points](https://boardgamegeek.com/boardgamemechanic/2987/hidden-victory-points) | - | We have a goal, not points |
| [Highest-Lowest Scoring](https://boardgamegeek.com/boardgamemechanic/2889/highest-lowest-scoring) | - | We have a goal, not points |
| [Impulse Movement](https://boardgamegeek.com/boardgamemechanic/2952/impulse-movement) | - | Turns split into small steps |
| [Income](https://boardgamegeek.com/boardgamemechanic/2902/income) | Operator | Money for doing nothing. We decided Salvage is never collected automatically |
| [Interrupts](https://boardgamegeek.com/boardgamemechanic/2837/interrupts) | - | Everyone can already react at any time |
| [Loans](https://boardgamegeek.com/boardgamemechanic/2904/loans) | Operator | Spend now, repay later. Clever, but one more thing to explain |
| [Market](https://boardgamegeek.com/boardgamemechanic/2900/market) | Operator | Changing prices for upgrades. Too much for a support role |
| [Measurement Movement](https://boardgamegeek.com/boardgamemechanic/2949/measurement-movement) | - | Moving by measured distance. Free movement already does this |
| [Memory](https://boardgamegeek.com/boardgamemechanic/2047/memory) | - | The map remembers what you've seen, so players don't have to |
| [Movement Points](https://boardgamegeek.com/boardgamemechanic/2947/movement-points) | - | A movement budget per turn |
| [Narrative Choice / Paragraph](https://boardgamegeek.com/boardgamemechanic/2851/narrative-choice-paragraph) | Team | Story choices. Slows a live match, though short events could borrow from it |
| [Negotiation](https://boardgamegeek.com/boardgamemechanic/2915/negotiation) | - | Needs rival players with time to talk |
| [Ownership](https://boardgamegeek.com/boardgamemechanic/2911/ownership) | - | Buildings belong to the team |
| [Pattern Building](https://boardgamegeek.com/boardgamemechanic/2048/pattern-building) | Operator | Bonuses for shapes. Would feel arbitrary here |
| [Pattern Recognition](https://boardgamegeek.com/boardgamemechanic/2060/pattern-recognition) | - | Fine for a mini-game, not for this one |
| [Physical Removal](https://boardgamegeek.com/boardgamemechanic/2989/physical-removal) | Soldier | Knocking things over. Physics toys, a big job for little gain |
| [Player Elimination](https://boardgamegeek.com/boardgamemechanic/2685/player-elimination) | - | Being out for good is no fun. We respawn, except at liftoff |
| [Point to Point Movement](https://boardgamegeek.com/boardgamemechanic/2078/point-point-movement) | - | Moving along fixed links. We use free movement |
| [Prisoner's Dilemma](https://boardgamegeek.com/boardgamemechanic/2858/prisoners-dilemma) | - | Trust or betray. Works against the team |
| [Programmed Movement](https://boardgamegeek.com/boardgamemechanic/2953/programmed-movement) | Operator | Planning moves in advance. Standing Orders are enough |
| [Relative Movement](https://boardgamegeek.com/boardgamemechanic/2954/relative-movement) | - | Used for abstract chases |
| [Resource to Move](https://boardgamegeek.com/boardgamemechanic/2948/resource-move) | Operator | Fuel for the Truck. Moving already costs lost production |
| [Rock-Paper-Scissors](https://boardgamegeek.com/boardgamemechanic/2003/rock-paper-scissors) | Operator | Unit types that beat each other. Needs different Robot types, which we ruled out for now |
| [Score-and-Reset Game](https://boardgamegeek.com/boardgamemechanic/2823/score-and-reset-game) | - | Several short rounds. Our matches build up to one launch |
| [Set Collection](https://boardgamegeek.com/boardgamemechanic/2004/set-collection) | Miner | Collecting matching items. Close to more resource types, which are on hold |
| [Simulation](https://boardgamegeek.com/boardgamemechanic/2070/simulation) | - | We aim for fun over realism |
| [Single Loser Game](https://boardgamegeek.com/boardgamemechanic/2821/single-loser-game) | - | The team wins or loses together |
| [Speed Matching](https://boardgamegeek.com/boardgamemechanic/2991/speed-matching) | - | Quick matching mini-games. Would pull players out of the action |
| [Square Grid](https://boardgamegeek.com/boardgamemechanic/2940/square-grid) | - | We use free movement |
| [Stock Holding](https://boardgamegeek.com/boardgamemechanic/2005/stock-holding) | - | Shares in a company. Off theme |
| [Storytelling](https://boardgamegeek.com/boardgamemechanic/2027/storytelling) | - | Players telling stories as the game itself |
| [Targeted Clues](https://boardgamegeek.com/boardgamemechanic/2866/targeted-clues) | - | A word-clue game |
| [Traitor Game](https://boardgamegeek.com/boardgamemechanic/2814/traitor-game) | - | Same reason: it breaks trust in a co-op team |
| [Victory Points as a Resource](https://boardgamegeek.com/boardgamemechanic/2874/victory-points-resource) | - | We have a goal, not points |
| [Worker Placement, Different Worker Types](https://boardgamegeek.com/boardgamemechanic/2933/worker-placement-different-worker-types) | Operator | Robots with different jobs. Not for now: it's the Ground Players' territory |

## Tabletop only

They solve problems that cards, dice, paper or turns create. A video game could imitate them, but a live action game has no use for them.

[Acting](https://boardgamegeek.com/boardgamemechanic/2073/acting), [Action Drafting](https://boardgamegeek.com/boardgamemechanic/2838/action-drafting), [Action Retrieval](https://boardgamegeek.com/boardgamemechanic/2839/action-retrieval), [Action/Event](https://boardgamegeek.com/boardgamemechanic/2840/actionevent), [Area-Impulse](https://boardgamegeek.com/boardgamemechanic/2021/area-impulse), [Auction: Dexterity](https://boardgamegeek.com/boardgamemechanic/2930/auction-dexterity), [Auction: Dutch](https://boardgamegeek.com/boardgamemechanic/2924/auction-dutch), [Auction: Dutch Priority](https://boardgamegeek.com/boardgamemechanic/2931/auction-fixed-placement), [Auction: English](https://boardgamegeek.com/boardgamemechanic/2918/auction-english), [Auction: Fixed Placement](https://boardgamegeek.com/boardgamemechanic/2930/auction-dexterity), [Auction: Sealed Bid](https://boardgamegeek.com/boardgamemechanic/2920/auction-sealed-bid), [Auction: Turn Order Until Pass](https://boardgamegeek.com/boardgamemechanic/2919/auction-turn-order-until-pass), [Bingo](https://boardgamegeek.com/boardgamemechanic/2999/bingo), [Campaign / Battle Card Driven](https://boardgamegeek.com/boardgamemechanic/2018/campaign-battle-card-driven), [Card Play Conflict Resolution](https://boardgamegeek.com/boardgamemechanic/2857/card-play-conflict-resolution), [Chit-Pull System](https://boardgamegeek.com/boardgamemechanic/2041/card-drafting), [Constrained Bidding](https://boardgamegeek.com/boardgamemechanic/2922/constrained-bidding), [Crayon Rail System](https://boardgamegeek.com/boardgamemechanic/2010/crayon-rail-system), [Cube Tower](https://boardgamegeek.com/boardgamemechanic/2990/cube-tower), [Dice Rolling](https://boardgamegeek.com/boardgamemechanic/2072/dice-rolling), [Die Icon Resolution](https://boardgamegeek.com/boardgamemechanic/2856/die-icon-resolution), [Different Dice Movement](https://boardgamegeek.com/boardgamemechanic/2950/different-dice-movement), [Flicking](https://boardgamegeek.com/boardgamemechanic/2860/flicking), [Follow](https://boardgamegeek.com/boardgamemechanic/2843/follow), [Hand Management](https://boardgamegeek.com/boardgamemechanic/2040/hand-management), [I Cut, You Choose](https://boardgamegeek.com/boardgamemechanic/2906/i-cut-you-choose), [Induction](https://boardgamegeek.com/boardgamemechanic/3003/induction), [Ladder Climbing](https://boardgamegeek.com/boardgamemechanic/2980/ladder-climbing), [Layering](https://boardgamegeek.com/boardgamemechanic/3001/layering), [Line Drawing](https://boardgamegeek.com/boardgamemechanic/2039/line-drawing), [Lose a Turn](https://boardgamegeek.com/boardgamemechanic/2836/lose-turn), [Mancala](https://boardgamegeek.com/boardgamemechanic/2955/mancala), [Matching](https://boardgamegeek.com/boardgamemechanic/3007/matching), [Melding and Splaying](https://boardgamegeek.com/boardgamemechanic/2981/melding-and-splaying), [Minimap Resolution](https://boardgamegeek.com/boardgamemechanic/2863/minimap-resolution), [Move Through Deck](https://boardgamegeek.com/boardgamemechanic/2962/move-through-deck), [Movement Template](https://boardgamegeek.com/boardgamemechanic/2963/movement-template), [Multiple-Lot Auction](https://boardgamegeek.com/boardgamemechanic/2927/multiple-lot-auction), [Order Counters](https://boardgamegeek.com/boardgamemechanic/2844/order-counters), [Paper-and-Pencil](https://boardgamegeek.com/boardgamemechanic/2055/paper-and-pencil), [Passed Action Token](https://boardgamegeek.com/boardgamemechanic/2835/passed-action-token), [Pattern Movement](https://boardgamegeek.com/boardgamemechanic/2946/pattern-movement), [Pieces as Map](https://boardgamegeek.com/boardgamemechanic/2964/pieces-map), [Player Judge](https://boardgamegeek.com/boardgamemechanic/2865/player-judge), [Predictive Bid](https://boardgamegeek.com/boardgamemechanic/3006/predictive-bid), [Ratio / Combat Results Table](https://boardgamegeek.com/boardgamemechanic/2855/ratio-combat-results-table), [Re-rolling and Locking](https://boardgamegeek.com/boardgamemechanic/2870/re-rolling-and-locking), [Roll / Spin and Move](https://boardgamegeek.com/boardgamemechanic/2035/roll-spin-and-move), [Rondel](https://boardgamegeek.com/boardgamemechanic/2813/rondel), [Selection Order Bid](https://boardgamegeek.com/boardgamemechanic/2926/selection-order-bid), [Simultaneous Action Selection](https://boardgamegeek.com/boardgamemechanic/2020/simultaneous-action-selection), [Singing](https://boardgamegeek.com/boardgamemechanic/2038/singing), [Slide/Push](https://boardgamegeek.com/boardgamemechanic/3005/slidepush), [Stacking and Balancing](https://boardgamegeek.com/boardgamemechanic/2988/stacking-and-balancinghttps://boardgamegeek.com/boardgamemechanic/2988/stacking-and-balancing), [Stat Check Resolution](https://boardgamegeek.com/boardgamemechanic/2853/stat-check-resolution), [Static Capture](https://boardgamegeek.com/boardgamemechanic/2861/static-capture), [Time Track](https://boardgamegeek.com/boardgamemechanic/2663/time-track), [Track Movement](https://boardgamegeek.com/boardgamemechanic/2939/track-movement), [Trick-taking](https://boardgamegeek.com/boardgamemechanic/2009/trick-taking), [Turn Order: Auction](https://boardgamegeek.com/boardgamemechanic/2827/turn-order-auction), [Turn Order: Claim Action](https://boardgamegeek.com/boardgamemechanic/2829/turn-order-claim-action), [Turn Order: Pass Order](https://boardgamegeek.com/boardgamemechanic/2830/turn-order-pass-order), [Turn Order: Progressive](https://boardgamegeek.com/boardgamemechanic/2828/turn-order-progressive), [Turn Order: Random](https://boardgamegeek.com/boardgamemechanic/2985/turn-order-random), [Turn Order: Role Order](https://boardgamegeek.com/boardgamemechanic/2829/turn-order-claim-action), [Turn Order: Stat-Based](https://boardgamegeek.com/boardgamemechanic/2826/turn-order-stat-based), [Variable Phase Order](https://boardgamegeek.com/boardgamemechanic/2079/variable-phase-order), [Worker Placement with Dice Workers](https://boardgamegeek.com/boardgamemechanic/2935/worker-placement-dice-workers).
