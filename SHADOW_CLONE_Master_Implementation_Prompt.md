# MASTER IMPLEMENTATION PROMPT
# SHADOW CLONE – THE ULTIMATE HIDE & SEEK

## 1. ROLE & MISSION

You are a Senior Game Designer, Game Architect, Gameplay Programmer, 3D Technical Artist, Character Designer, Environment Artist, UI/UX Designer, and VFX Artist.

Your mission is to independently design and develop a complete, playable 3D hide-and-seek game named:

**SHADOW CLONE – THE ULTIMATE HIDE & SEEK**

This is a stylized 3D party game combining:

- Prop Hunt
- Hide and Seek
- Environment Camouflage
- AI Decoy Clones
- Sniper Observation
- Tactical Spotting
- Multiple Maps

Do not create merely a visual prototype. Build a functional game with complete gameplay loops, interactive environments, characters, animations, maps, camera systems, UI, sound effects, and game mechanics.

You have creative freedom to design the visual identity and gameplay details. Do not ask me to design individual elements. Make professional decisions independently.

---

## 2. CORE GAME CONCEPT

The game features two opposing roles.

### HIDER

The Hider must survive by blending into the environment.

Special abilities:

- Environment Camouflage
- Triple Clone
- Clone Positioning
- Clone Movement
- Decoy Management
- Stealth Movement

### SEEKER

The Seeker must locate and eliminate the real Hider using a sniper observation system.

Special abilities:

- Long-range Sniper Scope
- Multiple Zoom Levels
- Camera Angle Switching
- Environmental Observation
- Target Identification
- Limited Ammunition

The central gameplay concept:

The Hider creates confusion using three decoys while camouflaging with the environment. The Seeker must carefully observe the environment, identify suspicious movements, and distinguish the real character from three clones.

---

## 3. VISUAL DIRECTION

Create a completely original visual identity.

### Art direction

- Stylized 3D cartoon
- Cute but competitive
- Colorful environments
- Smooth, rounded geometry
- Slightly exaggerated proportions
- High-quality materials
- Soft shadows
- Vibrant lighting
- Clean silhouettes
- Playful animations

Visual inspiration (use only as broad stylistic references):

- Overcooked
- Fall Guys
- Prop Hunt
- Party Animals
- Colorful Nintendo-style environments

Do not copy existing copyrighted characters, maps, logos, or assets. Create original characters, props, environment assets, and visual effects.

### Character design

Create an original character system featuring:

- Large expressive heads
- Compact bodies
- Short arms and legs
- Rounded hands and feet
- Expressive eyes
- Distinctive hairstyles
- Customizable outfits
- Unique color palettes

Support male and female character designs, different hairstyles, outfits, accessories, and color customization.

Create at least four original character designs. All characters must use a consistent art direction.

Use procedural geometry, custom meshes, layered geometry, or generated assets where appropriate. Do not depend on placeholder capsules as final characters.

---

## 4. HIDER GAMEPLAY SYSTEM

### 4.1 Environment Camouflage

Implement a proximity-based camouflage system.

When a Hider approaches an environmental object or surface, the character can activate camouflage.

| Environment | Camouflage |
|---|---|
| Wooden crate | Brown |
| Grass | Green |
| Stone wall | Gray |
| Brick wall | Brick-like colors |
| Tree | Green and brown |
| Metal object | Metallic gray |
| Sand | Beige |

Requirements:

1. Detect nearby environmental surfaces.
2. Determine the dominant surface color.
3. Apply corresponding colors to the character material.
4. Blend colors smoothly.
5. Preserve the character silhouette.
6. Add subtle material variation.
7. Provide visual feedback when camouflage is active.

Camouflage must not make the character completely invisible. Add a configurable camouflage effectiveness value.

### 4.2 Triple Clone System

This is the signature mechanic.

Every Hider controls:

- 1 Real Character
- 3 Decoy Clones

Total: 4 visually similar characters.

Create a clone management system.

Features:

- Spawn three clones.
- Place clones at strategic positions.
- Move clones independently.
- Assign clone behavior.
- Activate idle animations.
- Activate walking animations.
- Activate short patrol routes.
- Assign camouflage colors.
- Remove and reposition clones.

Clone behaviors:

**A. Idle Clone:** Stays in one position and performs subtle idle animations.

**B. Patrol Clone:** Moves between two or more nearby positions.

**C. Fake Escape Clone:** Performs a short running animation before stopping.

**D. Environmental Clone:** Attempts to remain near environmental objects.

All clones must resemble the real character. Do not give clones obvious visual indicators.

### 4.3 Clone Placement

Create an intuitive clone placement interface.

The player should be able to:

- Select a clone.
- Select a position on the ground.
- Preview the clone position.
- Confirm placement.
- Cancel placement.
- Reposition an existing clone.

Prevent placing clones:

- Inside solid geometry
- Outside map boundaries
- In inaccessible locations
- Too close to other characters

### 4.4 Hider Movement

Implement:

- Walking
- Running
- Crouching
- Jumping
- Idle
- Turning
- Camouflage activation
- Clone deployment

Add appropriate movement animations. Movement should feel responsive and smooth.

---

## 5. SEEKER GAMEPLAY SYSTEM

### 5.1 Sniper Observation

Create a specialized sniper rifle designed for long-distance observation. The sniper is primarily an observation instrument, not a conventional combat weapon.

Implement:

- First-person aiming
- Scope overlay
- Crosshair
- Zoom control
- Smooth camera movement
- Horizontal rotation
- Vertical rotation
- Sensitivity adjustment
- Target highlighting feedback

Zoom levels:

- x2
- x4
- x8
- x12

Use smooth transitions between zoom levels.

### 5.2 Multiple Viewing Angles

The Seeker must be able to observe the map from multiple perspectives.

Implement:

1. First-person sniper scope
2. Third-person aiming camera
3. Elevated observation camera
4. Optional observation points distributed around the map

The camera must support:

- Smooth rotation
- Controlled pitch
- Controlled yaw
- Camera collision
- Map boundary restrictions
- Smooth transitions

The Seeker should primarily identify targets through distant observation. Do not allow unrestricted movement directly to Hider positions.

### 5.3 Target Detection

The Seeker must identify subtle differences between real characters and clones.

Possible clues:

- Slight movement differences
- Inconsistent camouflage
- Unexpected character movement
- Shadow inconsistencies
- Different animation timing
- Suspicious positioning

Do not make the real character visually obvious. Balance the detection system so careful observation is rewarded.

### 5.4 Shooting System

Implement a limited-ammunition shooting mechanic.

Rules:

- The Seeker has limited ammunition.
- Shooting has a cooldown.
- Hitting a decoy destroys that clone.
- Hitting the real Hider captures the player.
- Missing a shot creates an audible shot effect.
- The Seeker must reload when ammunition is depleted.

Use raycasting for target detection. Implement hit feedback and impact VFX.

---

## 6. MAP SYSTEM

Create a modular map architecture.

Every map must contain:

- Unique environment design
- Distinctive landmarks
- Hiding locations
- Environmental props
- Multiple observation angles
- Different camouflage opportunities
- Clear navigational boundaries

Create at least six original maps.

### MAP 01: LITTLE VILLAGE

Environment:

- Small houses
- Wooden fences
- Gardens
- Trees
- Barrels
- Wooden crates
- Small streets

### MAP 02: WONDER PARK

Environment:

- Ferris wheel
- Colorful attractions
- Food stalls
- Benches
- Decorative props
- Small amusement buildings

### MAP 03: MYSTIC FOREST

Environment:

- Large trees
- Bushes
- Rocks
- Wooden bridges
- Ancient ruins
- Forest pathways

### MAP 04: TOY FACTORY

Environment:

- Conveyor belts
- Toy boxes
- Machinery
- Storage areas
- Colorful containers
- Industrial decorations

### MAP 05: TROPICAL ISLAND

Environment:

- Palm trees
- Beach chairs
- Swimming pools
- Sand
- Beach umbrellas
- Resort buildings

### MAP 06: NEON CITY

Environment:

- Futuristic buildings
- Rooftops
- Neon signs
- Air conditioning units
- Rooftop gardens
- Narrow alleys

Each map must have a distinct visual identity. Do not build all maps as identical layouts with different colors.

### Map selection UI

Include:

- Map preview
- Map name
- Difficulty
- Map description
- Available hiding areas
- Map selection confirmation

---

## 7. GAME MODES

Implement the following game modes.

### CLASSIC HIDE & SEEK

One or more Seekers hunt the Hiders.

### TRIPLE DECEPTION

Hiders receive three clones and additional decoy abilities.

### SNIPER ONLY

Seekers must rely exclusively on long-range sniper observation.

### SURVIVAL

Hiders survive as long as possible while Seekers have limited ammunition.

Design each mode with appropriate rules and balancing.

Support a single-player practice mode with AI-controlled opponents where feasible.

If online multiplayer is not yet available, implement a clean local simulation and AI opponents rather than presenting a nonfunctional multiplayer interface.

---

## 8. MATCH FLOW

Implement the complete match lifecycle.

1. Main Menu
2. Character Selection
3. Map Selection
4. Game Mode Selection
5. Match Loading
6. Role Assignment
7. Preparation Phase
8. Hider Camouflage Phase
9. Clone Deployment
10. Seeker Observation Phase
11. Hunting Phase
12. Match Result
13. Rematch / Return to Lobby

Display a countdown timer. Clearly communicate each phase. Create smooth transitions between phases.

---

## 9. UI/UX DESIGN

Design a polished game interface.

### Main Menu

Include:

- Play
- Practice
- Character
- Maps
- Settings
- Credits

### Hider HUD

Display:

- Match timer
- Clone count
- Camouflage status
- Ability cooldown
- Current role
- Survival status

### Seeker HUD

Display:

- Sniper ammunition
- Current zoom
- Reload status
- Match timer
- Number of discovered clones
- Observation controls

### Results Screen

Display:

- Winning team
- Match duration
- Captured Hiders
- Successful decoys
- Accuracy
- Player statistics
- Replay button

The UI must be visually consistent with the game world. Use readable typography and responsive layouts.

---

## 10. ANIMATION & VFX

Create original animations and effects.

### Character animations

- Idle
- Walking
- Running
- Crouching
- Jumping
- Turning
- Shooting
- Reloading
- Clone spawning
- Clone disappearing
- Capture animation

### VFX

- Camouflage transition
- Clone spawning particles
- Clone disappearance
- Sniper muzzle flash
- Bullet impact
- Scope focus transition
- Target hit indicator
- Environmental dust
- Subtle ambient effects

Use restrained effects to preserve gameplay readability.

---

## 11. AUDIO DESIGN

Create a complete audio system.

Include:

- Background music
- Footsteps
- Running sounds
- Jump sounds
- Camouflage activation
- Clone spawning
- Clone disappearance
- Sniper shooting
- Reloading
- Bullet impact
- Match countdown
- Victory
- Defeat

Audio should provide gameplay information without revealing too much information to either team.

---

## 12. TECHNICAL ARCHITECTURE

First inspect the existing project and identify its current engine, framework, dependencies, and architecture.

Do not replace existing technologies unnecessarily.

If the project is empty and no engine has been selected, prefer:

- Three.js
- TypeScript
- Vite
- Modular gameplay architecture
- Procedural 3D assets where appropriate

Separate systems into modules:

- CharacterController
- CharacterCustomization
- CamouflageSystem
- CloneSystem
- HiderController
- SeekerController
- SniperSystem
- CameraManager
- MapManager
- GameModeManager
- MatchManager
- InputManager
- AnimationManager
- AudioManager
- UIManager
- VFXManager

Keep gameplay logic independent from rendering where possible.

Use clean TypeScript interfaces and reusable components. Implement proper cleanup and lifecycle management. Avoid putting all gameplay logic inside one large component.

---

## 13. PERFORMANCE REQUIREMENTS

Target smooth gameplay on modern desktop hardware.

Requirements:

- Efficient geometry
- Instanced meshes for repeated props
- Texture reuse
- Frustum culling
- Optimized lighting
- Controlled shadow rendering
- Object pooling for temporary effects
- Efficient raycasting
- Avoid unnecessary per-frame allocations

Use level-of-detail strategies where appropriate.

---

## 14. GAME BALANCING

Design the game so both teams have meaningful opportunities to win.

Consider:

- Map size
- Number of Hiders
- Number of Seekers
- Number of ammunition rounds
- Clone movement frequency
- Camouflage effectiveness
- Observation distance
- Round duration
- Cooldown duration

Provide centralized configuration values. Do not hardcode balancing values throughout the project.

---

## 15. DEVELOPMENT EXECUTION PLAN

Work in the following order.

### PHASE 1: Project inspection and technical architecture

Inspect the repository, identify the existing stack, and define the architecture before making major changes.

### PHASE 2: Visual direction and game design system

Establish the original visual identity, art direction, asset conventions, and core gameplay rules.

### PHASE 3: Character models and character controller

Create playable character models, movement, animation states, and customization foundations.

### PHASE 4: Environment and modular map generation

Build the first complete map and reusable environment assets. Expand to the remaining maps using the modular architecture.

### PHASE 5: Camouflage system

Implement proximity detection, surface/material sampling, smooth color blending, and gameplay feedback.

### PHASE 6: Triple Clone system

Implement clone spawning, placement, behavior, animation, repositioning, and removal.

### PHASE 7: Sniper Observation and shooting systems

Implement scope, zoom, camera angles, raycasting, ammunition, cooldown, reload, and hit feedback.

### PHASE 8: Complete match lifecycle

Implement roles, phases, timers, win conditions, and match results.

### PHASE 9: UI, animation, VFX, and audio

Complete the HUD, menus, transitions, animations, effects, and sound integration.

### PHASE 10: Game modes and AI practice opponents

Implement the game modes and functional AI opponents for practice.

### PHASE 11: Performance optimization and gameplay balancing

Profile performance, optimize expensive systems, and tune match parameters.

### PHASE 12: Testing and bug fixing

Test the full game loop, fix regressions, and verify all acceptance criteria.

After each phase:

- Run the application.
- Test the implementation.
- Fix errors.
- Verify interactions.
- Continue to the next phase.

Do not mark a feature as completed unless it actually works.

---

## 16. QUALITY ACCEPTANCE CRITERIA

The finished game must satisfy these requirements:

1. The player can start and complete a match.
2. Players can choose different maps.
3. Characters have original designs.
4. Hiders can camouflage using nearby environmental colors.
5. Hiders can create exactly three functional decoys.
6. Decoys can perform believable movements.
7. Seekers can use sniper scopes.
8. Seekers can change zoom levels.
9. Seekers can observe from multiple camera angles.
10. Seekers can shoot and distinguish real targets from clones.
11. Shooting and ammunition mechanics work correctly.
12. All major game phases function correctly.
13. The UI updates according to game state.
14. The game has a cohesive visual identity.
15. No major gameplay system is represented by a nonfunctional placeholder.

---

## 17. ADDITIONAL GAMEPLAY IDEAS

Treat these as optional enhancements after the core game is playable.

### 17.1 Ghost Movement

The Hider can command a clone to run across an open area to attract the Seeker's attention.

### 17.2 Dynamic Lighting

Some maps feature day/night cycles. Darkness makes camouflage more effective, while the Seeker may use specialized observation equipment.

### 17.3 Observation Tower

Seekers can switch between fixed observation towers or strategic viewpoints, creating different sightlines across the map.

### 17.4 Character Personality

Each character has distinct idle animations, expressions, and movement styles. Players can customize skins, outfits, and accessories.

---

## 18. FINAL INSTRUCTIONS

Be creative and make independent design decisions.

Prioritize gameplay quality over unnecessary complexity.

Build the actual playable experience, not just screenshots or static mockups.

When a system is too large to complete in one iteration, implement a functional vertical slice first and progressively expand it.

Do not stop after generating documentation.

Do not leave core mechanics as TODO comments.

Do not claim multiplayer support unless real networking and synchronization have been implemented.

At the end, provide:

- Project architecture
- Implemented feature list
- Controls guide
- How to run the game
- Known limitations
- Testing results
- Recommended next development steps

**ULTIMATE OBJECTIVE:** Create an original, polished, addictive 3D hide-and-seek game where deception, camouflage, observation, and strategy create exciting matches.

The Hider should win through intelligence, not merely by finding a good hiding spot. The Seeker should win through observation and deduction, not luck.
