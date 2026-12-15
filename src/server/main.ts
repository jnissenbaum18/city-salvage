// PASS 6: the real server.
//
// city = buildCity(CITY), once, shared by every match
// server = createServer((players) => createMatch(city, random seed, players))
// on a WebSocket opening: pass its messages to server.receive, and its closing to server.disconnected
// TICKS_PER_SECOND times a second: server.step()
// serve the client's files

export {}
