# Haven artwork

Open [catalog.html](catalog.html) locally to browse the frames and filter by sheet, runtime name, category or layer. The source toggle shows previews, color-key variants and individual exports. Rebuild with `node assets/catalog.mjs` on Node 24. It reads every PNG using Sharp and copies only the runtime sheets to public/art.

## CC0 sources

All four Kenney archives include their original License.txt. The OpenGameArt release has a source note. The original art remains in external/. The AppleDouble metadata in __MACOSX is not PNG artwork.

- [Kenney Roguelike Modern City](https://kenney.nl/assets/roguelike-modern-city) provides streets, walls, stores, roofs, trees and vehicles.
- [Kenney Roguelike RPG Pack](https://kenney.nl/assets/roguelike-rpg-pack) provides floors, furniture, containers, foliage and props.
- [Kenney Roguelike Characters](https://kenney.nl/assets/roguelike-characters) provides survivors and portraits.
- [Curt, Zombie RPG Sprites](https://opengameart.org/content/zombie-rpg-sprites) provides six walking sets.
- [Kenney Tiny Town](https://kenney.nl/assets/tiny-town) provides cottages, doors, pines and village props.

## Layout and use

catalog.json contains image dimensions, decoded RGBA hashes, transparency, source coordinates, roles and descriptive aliases. Group names for unused cells are estimates based on regions of each sheet. Individual exports map by row-major number. Some differ from the sheet, so separate exports are flagged. Color-key and packed files are alternatives to the runtime sheets.

Kenney cells are 16 pixels square on a 17 pixel pitch. Packed alternatives omit gutters. The atlas renderer skips gutters even for multi-cell art. Zombie rows are south, east, north and west, 36 px high. Use x offsets 0, 46, 92 and widths 33, 32, 32 with a 0-1-2-1 loop. The two single zombie poses and slime are reference extras.

Edit lib/sprites.ts for named source rectangles, lib/scenery.ts for world composition, lib/pixelWorld.ts for Haven. Physical footprints live in lib/field.ts. Terrain, routes and floors draw before foot-sorted walls, roof assemblies, furniture, trees, vehicles and actors. Effects and weather follow. Roof cutaways use the existing doorway state. The existing canvas art remains as a loading and failure fallback.

## Remaining gaps

- Kenney survivors are front-facing paper dolls. Use a walking bob until compatible directional body and outfit animations are available.
- Vehicles use side profiles mirrored for heading. Full turning sets and specialized damaged versions are missing.
- Some appliances and machinery use the closest cabinet or industrial prop. The building interiors retain their original compact footprints.
- Bespoke art remains for Haven construction plots, facility upgrades, skill effects and HUD controls. Dedicated variants for every specialty and damage stage are still needed.
