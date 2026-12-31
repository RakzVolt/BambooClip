// The wardrobe's catalogue. It has no three.js in it, so the page can list it at once.
export const SLOTS = [
  { id: 'hat', label: 'Hats', items: [['flowers', 'Flower crown'], ['bow', 'Ribbon'], ['beanie', 'Beanie'], ['cap', 'Cap'], ['crown', 'Crown'], ['straw', 'Straw hat'], ['party', 'Party cone'], ['headphones', 'Headphones'], ['tophat', 'Top hat'], ['wizard', 'Wizard'], ['santa', 'Santa'], ['pirate', 'Pirate'], ['cowboy', 'Cowboy'], ['graduate', 'Graduation'], ['viking', 'Viking'], ['halo', 'Halo'], ['propeller', 'Propeller'], ['bunny', 'Bunny ears'], ['frog', 'Frog cap'], ['mushroom', 'Mushroom']] },
  { id: 'glasses', label: 'Glasses', items: [['round', 'Round'], ['heart', 'Hearts'], ['star', 'Stars'], ['sun', 'Shades'], ['aviator', 'Aviator'], ['cateye', 'Cat eye'], ['nerd', 'Nerdy'], ['monocle', 'Monocle'], ['retro3d', '3D glasses'], ['pixel', 'Pixel'], ['snowflake', 'Snowflake'], ['daisy', 'Daisy'], ['cyber', 'Cyber visor'], ['ski', 'Ski goggles'], ['swim', 'Swim goggles'], ['eyepatch', 'Eye patch'], ['shutter', 'Shutter'], ['flutter', 'Butterfly'], ['rainbow', 'Rainbow'], ['hypno', 'Swirly']] },
  { id: 'neck', label: 'Necklaces', items: [['scarf', 'Scarf & coin'], ['pearls', 'Pearls'], ['lei', 'Flower lei'], ['bowtie', 'Bow tie'], ['medal', 'Gold medal'], ['chain', 'Gold chain'], ['collar', 'Bell collar'], ['tie', 'Necktie'], ['bandana', 'Bandana'], ['shells', 'Seashells'], ['crystal', 'Crystal'], ['locket', 'Heart locket'], ['dogtag', 'Dog tags'], ['candy', 'Candy'], ['whistle', 'Whistle'], ['camera', 'Camera'], ['mala', 'Bamboo beads'], ['ruff', 'Fur collar'], ['stars', 'Star string'], ['headset', 'Headset']] },
  { id: 'top', label: 'Jackets', items: [['hoodie', 'Hoodie'], ['varsity', 'Varsity'], ['raincoat', 'Raincoat'], ['sweater', 'Sweater'], ['denim', 'Denim'], ['leather', 'Leather'], ['kimono', 'Kimono'], ['tux', 'Tuxedo'], ['jersey', 'Jersey'], ['stripes', 'Sailor stripes'], ['puffer', 'Puffer'], ['space', 'Space suit'], ['overalls', 'Overalls'], ['batik', 'Batik'], ['hawaii', 'Hawaiian'], ['xmas', 'Christmas'], ['cardigan', 'Cardigan'], ['armor', 'Armour'], ['galaxy', 'Galaxy'], ['safety', 'Safety vest']] },
  { id: 'back', label: 'Backpacks', items: [['backpack', 'Backpack'], ['wings', 'Fairy wings'], ['cape', 'Cape'], ['angel', 'Angel wings'], ['bat', 'Bat wings'], ['dragon', 'Dragon'], ['monarch', 'Butterfly'], ['jetpack', 'Jetpack'], ['balloons', 'Balloons'], ['guitar', 'Guitar'], ['surfboard', 'Surfboard'], ['quiver', 'Arrows'], ['turtle', 'Turtle shell'], ['basket', 'Bamboo basket'], ['parasol', 'Parasol'], ['kite', 'Kite'], ['rocket', 'Rocket'], ['randoseru', 'School bag'], ['fairy', 'Firefly jar'], ['swords', 'Twin swords']] },
  { id: 'feet', label: 'Shoes', items: [['sneakers', 'Sneakers'], ['boots', 'Rain boots'], ['hightops', 'High tops'], ['skates', 'Roller skates'], ['iceskates', 'Ice skates'], ['cowboy', 'Cowboy boots'], ['santa', 'Santa boots'], ['moon', 'Moon boots'], ['bunny', 'Bunny slippers'], ['sandals', 'Sandals'], ['ballet', 'Ballet'], ['flippers', 'Flippers'], ['clogs', 'Clogs'], ['football', 'Football'], ['socks', 'Striped socks'], ['rocket', 'Rocket boots'], ['lightup', 'Light-up'], ['cloud', 'Cloud'], ['hermes', 'Winged'], ['duck', 'Duck']] },
] as const

/** Pieces that sparkle, glow or give something off. */
export const EFFECTS = new Set(['hat-crown', 'hat-headphones', 'hat-wizard', 'hat-halo', 'hat-party', 'hat-mushroom', 'hat-propeller', 'glasses-heart', 'glasses-snowflake', 'glasses-cyber', 'glasses-swim', 'glasses-flutter', 'glasses-rainbow', 'glasses-hypno', 'neck-chain', 'neck-crystal', 'neck-locket', 'neck-camera', 'neck-stars', 'neck-headset', 'top-space', 'top-xmas', 'top-armor', 'top-galaxy', 'back-wings', 'back-angel', 'back-jetpack', 'back-monarch', 'back-rocket', 'back-guitar', 'back-parasol', 'back-fairy', 'back-dragon', 'feet-skates', 'feet-iceskates', 'feet-santa', 'feet-flippers', 'feet-rocket', 'feet-lightup', 'feet-cloud', 'feet-hermes'])

export type Slot = (typeof SLOTS)[number]['id']
export type Outfit = (typeof SLOTS)[number]['items'][number][0]
/** What is worn in each place; a missing slot is bare. */
export type Look = Partial<Record<Slot, Outfit>>
export const FIRST_LOOK: Look = { hat: 'flowers', neck: 'scarf' }

/** Reads a saved look, dropping anything that is no longer in the catalogue. */
export function readLook(saved: string | null): Look {
  try {
    const raw = JSON.parse(saved ?? 'null') as Record<string, unknown> | null
    if (!raw || typeof raw !== 'object') return FIRST_LOOK
    const look: Look = {}
    for (const { id, items } of SLOTS) {
      const found = items.find(i => i[0] === raw[id])
      if (found) look[id] = found[0]
    }
    return look
  } catch { return FIRST_LOOK }
}
