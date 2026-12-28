// The wardrobe's catalogue. It has no three.js in it, so the page can list it at once.
export const SLOTS = [
  { id: 'hat', label: 'Hats', items: [['flowers', 'Flower crown'], ['bow', 'Ribbon'], ['beanie', 'Beanie'], ['cap', 'Cap'], ['crown', 'Crown'], ['straw', 'Straw hat'], ['party', 'Party cone'], ['headphones', 'Headphones']] },
  { id: 'glasses', label: 'Glasses', items: [['round', 'Round'], ['heart', 'Hearts'], ['star', 'Stars'], ['sun', 'Shades']] },
  { id: 'neck', label: 'Necklaces', items: [['scarf', 'Scarf & coin'], ['pearls', 'Pearls'], ['lei', 'Flower lei'], ['bowtie', 'Bow tie'], ['medal', 'Gold medal']] },
  { id: 'top', label: 'Jackets', items: [['hoodie', 'Hoodie'], ['varsity', 'Varsity'], ['raincoat', 'Raincoat'], ['sweater', 'Sweater']] },
  { id: 'back', label: 'Backpacks', items: [['backpack', 'Backpack'], ['wings', 'Fairy wings'], ['cape', 'Cape']] },
  { id: 'feet', label: 'Shoes', items: [['sneakers', 'Sneakers'], ['boots', 'Rain boots']] },
] as const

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
