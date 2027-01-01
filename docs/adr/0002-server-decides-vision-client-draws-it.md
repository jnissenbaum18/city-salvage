# The server decides what is seen; each client draws the light

**Update (26 Dec 2026):** written for the Truck game. The split stands for Hero, Army, Factory: the server decides what each team sees, AI teams included, and sends nothing else. The lights, wall panels and Scanner don't apply: the client draws fog of war on a flat map.

Vision is drawn as a point light from each friendly entity's chest, with walls casting shadows, and that per-pixel lighting is too expensive to run on the server. We therefore split it. The authoritative server decides, with coarse line-of-sight checks, which entities are Observed and which wall panels and terrain tiles become Mapped, and records Mapping at that granularity. Each client draws the bright, currently Observed area and the Vision Radius bubbles itself, as shadow-casting point lights on the GPU, from entity positions it already receives.

## Considered Options

- **Server computes everything, including the lit area:** rejected because the per-pixel lighting would be far too costly on the server and too heavy to send over the network.
- **Clients compute vision, including Observed and Mapped:** rejected because it breaks the authoritative server (ADR 0001) and lets a modified client see enemies it shouldn't.

## Consequences

The bright area a client draws and the server's Observed set can disagree at the edges. The server's answer always wins for gameplay, including Silhouettes and what the Scanner may show. The client's lighting is only visual.
