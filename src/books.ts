/** HomoeoLM-1 book catalog and canonical remedy matching. */

import type { BookSummary } from './contracts.ts'

export const BOOKS: readonly BookSummary[] = [
  { bookId: 'allen_keynotes', title: "Allen's Keynotes and Characteristics", author: 'H. C. Allen' },
  { bookId: 'boenninghausen_tpb', title: "Boenninghausen's Therapeutic Pocket Book", author: 'C. M. F. von Boenninghausen' },
  { bookId: 'boericke_mm', title: "Boericke's Pocket Manual of Homoeopathic Materia Medica", author: 'William Boericke' },
  { bookId: 'boger_synoptic', title: "Boger's Synoptic Key of the Materia Medica", author: 'C. M. Boger' },
  { bookId: 'kent_repertory', title: "Kent's Repertory of the Homoeopathic Materia Medica", author: 'J. T. Kent' },
]

export const BOOK_TITLES: readonly string[] = BOOKS.map((book) => book.title)

const BOOK_PATTERNS: readonly (readonly [string, RegExp])[] = [
  ["Allen's Keynotes and Characteristics", /\ballen(?:'s|\s+keynotes)?\b|\ballen'?s\s+keynotes\b/i],
  ["Boenninghausen's Therapeutic Pocket Book", /\bboenninghausen\b|\btherapeutic\s+pocket\s+book\b/i],
  ["Boericke's Pocket Manual of Homoeopathic Materia Medica", /\bboericke\b|\bboericke'?s\s+pocket\s+manual\b/i],
  ["Boger's Synoptic Key of the Materia Medica", /\bboger\b|\bsynoptic\s+key\b/i],
  ["Kent's Repertory of the Homoeopathic Materia Medica", /\bkent\b|\bkent'?s\s+repertory\b/i],
]

export const CANONICAL_REMEDY_NAMES: readonly string[] = [
  'Abrotanum',
  'Aceticum acidum',
  'Aconitum napellus',
  'Actaea racemosa',
  'Aesculus hippocastanum',
  'Aethusa cynapium',
  'Agaricus muscarius',
  'Agnus castus',
  'Allium cepa',
  'Aloe socotrina',
  'Alumina',
  'Ambra grisea',
  'Ammonium carbonicum',
  'Ammonium muriaticum',
  'Anacardium orientale',
  'Antimonium crudum',
  'Antimonium tartaricum',
  'Apis mellifica',
  'Apocynum cannabinum',
  'Argentum metallicum',
  'Argentum nitricum',
  'Arnica montana',
  'Arsenicum album',
  'Arsenicum iodatum',
  'Arum triphyllum',
  'Asafoetida',
  'Aurum metallicum',
  'Baptisia tinctoria',
  'Baryta carbonica',
  'Baryta muriatica',
  'Belladonna',
  'Benzoicum acidum',
  'Berberis vulgaris',
  'Bismuthum',
  'Borax',
  'Bovista',
  'Bromium',
  'Bryonia alba',
  'Cactus grandiflorus',
  'Caladium seguinum',
  'Calcarea carbonica',
  'Calcarea fluorica',
  'Calcarea phosphorica',
  'Calcarea sulphurica',
  'Camphora',
  'Cannabis indica',
  'Cannabis sativa',
  'Cantharis',
  'Capsicum',
  'Carbo animalis',
  'Carbo vegetabilis',
  'Carcinosinum',
  'Caulophyllum',
  'Causticum',
  'Chamomilla',
  'Chelidonium majus',
  'Cicuta virosa',
  'Cina',
  'Cinchona officinalis',
  'Clematis erecta',
  'Cocculus indicus',
  'Coccus cacti',
  'Coffea cruda',
  'Colchicum autumnale',
  'Colocynthis',
  'Conium maculatum',
  'Crocus sativus',
  'Crotalus horridus',
  'Croton tiglium',
  'Cuprum metallicum',
  'Cyclamen europaeum',
  'Digitalis purpurea',
  'Dioscorea villosa',
  'Drosera rotundifolia',
  'Dulcamara',
  'Eupatorium perfoliatum',
  'Euphrasia officinalis',
  'Ferrum metallicum',
  'Ferrum phosphoricum',
  'Fluoricum acidum',
  'Gelsemium sempervirens',
  'Glonoinum',
  'Graphites',
  'Guaiacum',
  'Hamamelis virginica',
  'Helleborus niger',
  'Hepar sulphuris calcareum',
  'Hydrastis canadensis',
  'Hyoscyamus niger',
  'Hypericum perforatum',
  'Ignatia amara',
  'Iodium',
  'Ipecacuanha',
  'Iris versicolor',
  'Kali arsenicosum',
  'Kali bichromicum',
  'Kali bromatum',
  'Kali carbonicum',
  'Kali iodatum',
  'Kali muriaticum',
  'Kali nitricum',
  'Kali phosphoricum',
  'Kali sulphuricum',
  'Kalmia latifolia',
  'Kreosotum',
  'Lac caninum',
  'Lac defloratum',
  'Lachesis muta',
  'Ledum palustre',
  'Lilium tigrinum',
  'Lycopodium clavatum',
  'Lyssinum',
  'Magnesia carbonica',
  'Magnesia muriatica',
  'Magnesia phosphorica',
  'Manganum aceticum',
  'Medorrhinum',
  'Mercurius corrosivus',
  'Mercurius cyanatus',
  'Mercurius dulcis',
  'Mercurius iodatus flavus',
  'Mercurius iodatus ruber',
  'Mercurius solubilis',
  'Mezereum',
  'Millefolium',
  'Moschus',
  'Muriaticum acidum',
  'Naja tripudians',
  'Natrum arsenicosum',
  'Natrum carbonicum',
  'Natrum muriaticum',
  'Natrum phosphoricum',
  'Natrum sulphuricum',
  'Nitricum acidum',
  'Nux moschata',
  'Nux vomica',
  'Opium',
  'Petroleum',
  'Phosphoricum acidum',
  'Phosphorus',
  'Phytolacca decandra',
  'Picricum acidum',
  'Platina',
  'Plumbum metallicum',
  'Podophyllum peltatum',
  'Psorinum',
  'Pulsatilla nigricans',
  'Pyrogenium',
  'Ranunculus bulbosus',
  'Rheum',
  'Rhododendron',
  'Rhus toxicodendron',
  'Rumex crispus',
  'Ruta graveolens',
  'Sabadilla',
  'Sabina',
  'Sambucus nigra',
  'Sanguinaria canadensis',
  'Sarsaparilla',
  'Secale cornutum',
  'Selenium',
  'Senega',
  'Sepia officinalis',
  'Silicea terra',
  'Spigelia anthelmia',
  'Spongia tosta',
  'Squilla maritima',
  'Stannum metallicum',
  'Staphysagria',
  'Stramonium',
  'Strontiana carbonica',
  'Sulphur',
  'Sulphuricum acidum',
  'Symphytum officinale',
  'Syphilinum',
  'Tabacum',
  'Taraxacum',
  'Tarentula hispanica',
  'Terebinthina',
  'Thuja occidentalis',
  'Tuberculinum',
  'Urtica urens',
  'Valeriana',
  'Veratrum album',
  'Veratrum viride',
  'Zincum metallicum',
]

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Canonical single-word remedies that also appear as common English nouns. */
export const ENGLISH_NOUN_REMEDIES: ReadonlySet<string> = new Set([
  'Petroleum',
  'Borax',
  'Opium',
  'Sulphur',
  'Phosphorus',
])

// Unambiguous homoeopathic short names and abbreviations (never bare salt genera like calcarea/arsenicum/ferrum/mercurius).
const REMEDY_ALIASES: readonly (readonly [string, string])[] = [
  ['bryonia', 'Bryonia alba'],
  ['pulsatilla', 'Pulsatilla nigricans'],
  ['lycopodium', 'Lycopodium clavatum'],
  ['silicea', 'Silicea terra'],
  ['lachesis', 'Lachesis muta'],
  ['gelsemium', 'Gelsemium sempervirens'],
  ['ignatia', 'Ignatia amara'],
  ['arnica', 'Arnica montana'],
  ['aconite', 'Aconitum napellus'],
  ['calc carb', 'Calcarea carbonica'],
  ['calc phos', 'Calcarea phosphorica'],
  ['calc fluor', 'Calcarea fluorica'],
  ['calc sulph', 'Calcarea sulphurica'],
  ['ars alb', 'Arsenicum album'],
  ['ars iod', 'Arsenicum iodatum'],
  ['rhus tox', 'Rhus toxicodendron'],
  ['nat mur', 'Natrum muriaticum'],
  ['nat sulph', 'Natrum sulphuricum'],
  ['nat phos', 'Natrum phosphoricum'],
  ['nat carb', 'Natrum carbonicum'],
  ['kali bich', 'Kali bichromicum'],
  ['kali carb', 'Kali carbonicum'],
  ['kali phos', 'Kali phosphoricum'],
  ['mag phos', 'Magnesia phosphorica'],
  ['mag carb', 'Magnesia carbonica'],
  ['hepar sulph', 'Hepar sulphuris calcareum'],
  ['ant tart', 'Antimonium tartaricum'],
  ['ant crud', 'Antimonium crudum'],
  ['arg nit', 'Argentum nitricum'],
  ['merc sol', 'Mercurius solubilis'],
  ['merc cor', 'Mercurius corrosivus'],
  ['carbo veg', 'Carbo vegetabilis'],
  ['nux vom', 'Nux vomica'],
  ['phos acid', 'Phosphoricum acidum'],
  ['phos ac', 'Phosphoricum acidum'],
  ['nit acid', 'Nitricum acidum'],
  ['nit ac', 'Nitricum acidum'],
]

const CANONICAL_PATTERNS: readonly (readonly [string, RegExp])[] = [
  ...CANONICAL_REMEDY_NAMES.map((name): readonly [string, RegExp] => [
    name,
    new RegExp(`(?<![a-z])${escapeRegex(name.toLowerCase())}(?![a-z])`),
  ]),
  ...REMEDY_ALIASES.map(([alias, canonical]): readonly [string, RegExp] => [
    canonical,
    new RegExp(`(?<![a-z])${escapeRegex(alias)}(?![a-z])`),
  ]),
]

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, "'")
    .replace(/-/g, ' ')
}

/** Identify which of the five HomoeoLM-1 books are cited in `text`. */
export function detectBooksCited(text: string): string[] {
  const normalized = normalizeForMatch(text || '')
  return BOOK_PATTERNS.filter(([, pattern]) => pattern.test(normalized)).map(([title]) => title)
}

/** Return deduplicated canonical remedies mentioned by full name in `text`. */
export function extractRemediesFromText(text: string): string[] {
  if (!text) return []
  const normalized = normalizeForMatch(text)
  const found: string[] = []
  const seen = new Set<string>()
  for (const [canonical, pattern] of CANONICAL_PATTERNS) {
    if (pattern.test(normalized) && !seen.has(canonical)) {
      seen.add(canonical)
      found.push(canonical)
    }
  }
  return found
}
