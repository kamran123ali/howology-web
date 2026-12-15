// Interest catalog and domain inference, from iOS Models/TopicInterests.swift.

export interface Interest {
  id: string
  title: string
  icon: string
  domain: string
}

export const INTERESTS: Interest[] = [
  { id: 'space', title: 'Space & Planets', icon: 'moon.stars.fill', domain: 'astronomy' },
  { id: 'human-body', title: 'Human Body', icon: 'heart.fill', domain: 'biology' },
  { id: 'animals', title: 'Animals & Wildlife', icon: 'pawprint.fill', domain: 'biology' },
  { id: 'plants', title: 'Plants & Nature', icon: 'leaf.fill', domain: 'biology' },
  { id: 'dinosaurs', title: 'Dinosaurs & Fossils', icon: 'fossil.shell.fill', domain: 'biology' },
  { id: 'atoms', title: 'Atoms & Elements', icon: 'atom', domain: 'chemistry' },
  { id: 'reactions', title: 'Chemical Reactions', icon: 'testtube.2', domain: 'chemistry' },
  { id: 'forces', title: 'Forces & Motion', icon: 'figure.run', domain: 'physics' },
  { id: 'energy', title: 'Energy & Electricity', icon: 'bolt.fill', domain: 'physics' },
  { id: 'earth', title: 'Earth & Weather', icon: 'cloud.sun.fill', domain: 'earth' },
  { id: 'oceans', title: 'Oceans & Sea Life', icon: 'water.waves', domain: 'biology' },
  { id: 'technology', title: 'Robots & Technology', icon: 'cpu.fill', domain: 'engineering' },
  { id: 'weather-extremes', title: 'Storms & Extreme Weather', icon: 'tornado', domain: 'earth' },
  { id: 'genetics', title: 'Cells & Genetics', icon: 'dna', domain: 'biology' },
]

const KEYWORDS: [string, string[]][] = [
  ['astronomy', ['space', 'planet', 'star', 'galaxy', 'moon', 'solar', 'cosmos', 'asteroid', 'comet', 'universe', 'nebula', 'telescope', 'the planets', 'orbit', 'eclipse', 'black hole']],
  ['physics', ['force', 'energy', 'motion', 'gravity', 'quantum', 'light', 'electric', 'magnet', 'relativity', 'wave', 'particle', 'thermo', 'nuclear']],
  ['chemistry', ['atom', 'element', 'chemical', 'molecule', 'reaction', 'acid', 'periodic', 'compound', 'ion', 'bond', 'metal']],
  ['biology', ['cell', 'dna', 'animal', 'plant', 'body', 'brain', 'gene', 'evolution', 'dinosaur', 'ocean', 'species', 'virus', 'bacteria', 'ecosystem', 'organ', 'insect', 'bird', 'fish', 'tree', 'flower']],
  ['earth', ['earth', 'weather', 'climate', 'volcano', 'earthquake', 'rock', 'mineral', 'geology', 'storm', 'glacier']],
  ['engineering', ['robot', 'computer', 'machine', 'engineer', 'technology', 'ai', 'circuit', 'rocket']],
]

export function inferDomain(text: string): string | null {
  const t = text.toLowerCase()
  for (const [domain, words] of KEYWORDS) {
    if (words.some((w) => t.includes(w))) return domain
  }
  return null
}

/** Domains ranked by how many picked interests fall in them; ties keep first-seen order. */
export function preferredDomains(interests: string[], custom: string[]): string[] {
  const counts = new Map<string, number>()
  const bump = (d: string | null | undefined) => d && counts.set(d, (counts.get(d) ?? 0) + 1)
  for (const id of interests) bump(INTERESTS.find((i) => i.id === id)?.domain)
  for (const topic of custom) bump(inferDomain(topic))
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([d]) => d)
}

export const FALLBACK_SEARCHES: Record<string, string[]> = {
  astronomy: ['Black holes', 'The Solar System', 'Phases of the Moon', 'How stars are born', 'Mars exploration'],
  biology: ['How cells work', 'Human DNA', 'Photosynthesis', 'Animal habitats', 'The human heart'],
  chemistry: ['Atoms and elements', 'The periodic table', 'Chemical reactions', 'Acids and bases', 'How molecules bond'],
  physics: ["Newton's laws", 'Gravity', 'Forms of energy', 'Electricity', 'How light travels'],
  earth: ['The water cycle', 'Volcanoes', 'Weather and climate', 'Earthquakes', 'How rocks form'],
  engineering: ['How robots work', 'Simple machines', 'How computers work', 'Rocket engineering', 'Electric circuits'],
}

/** Normalises "Astronomy & Space", "astronomy-space" and friends to one key. */
export function canonicalDomain(domain: string | null | undefined): string {
  const d = (domain ?? '').toLowerCase()
  if (d.includes('astro') || d.includes('space')) return 'astronomy'
  if (d.includes('phys')) return 'physics'
  if (d.includes('chem')) return 'chemistry'
  if (d.includes('bio')) return 'biology'
  if (d.includes('earth') || d.includes('environment')) return 'earth'
  if (d.includes('math')) return 'mathematics'
  if (d.includes('computer') || d === 'cs') return 'computer science'
  if (d.includes('engineer')) return 'engineering'
  if (d.includes('medic') || d.includes('health')) return 'medicine'
  return d
}

export function domainColor(domain: string | null | undefined): string {
  switch (canonicalDomain(domain)) {
    case 'physics': return 'var(--c-info)'
    case 'chemistry': return 'var(--c-coral)'
    case 'biology': return 'var(--c-primary)'
    case 'earth': return '#3FB984'
    case 'astronomy': return 'var(--c-secondary)'
    case 'mathematics': return '#F2994A'
    case 'computer science': return '#2D9CDB'
    case 'engineering': return '#BB6BD9'
    case 'medicine': return '#EB5757'
    default: return 'var(--c-secondary)'
  }
}
