// The backend and the iOS app name icons by SF Symbol. This maps those names
// to the closest drawing in the web icon set.

import {
  Atom, BookOpen, Brain, CloudSun, Cpu, Crown, Dna, Droplet, FlaskConical, Globe, Heart, Leaf, Lightbulb,
  MoonStar, PawPrint, PersonStanding, Rocket, Shell, Sparkles, Star, Sun, TestTubes, Tornado, Waves, Zap,
  type LucideIcon,
} from 'lucide-react'

const SF: Record<string, LucideIcon> = {
  atom: Atom,
  'leaf.fill': Leaf,
  'drop.fill': Droplet,
  'figure.run': PersonStanding,
  'globe.americas.fill': Globe,
  'globe.europe.africa.fill': Globe,
  'heart.fill': Heart,
  sparkles: Sparkles,
  'bolt.fill': Zap,
  'cpu.fill': Cpu,
  'lightbulb.fill': Lightbulb,
  'crown.fill': Crown,
  'moon.stars.fill': MoonStar,
  'pawprint.fill': PawPrint,
  'fossil.shell.fill': Shell,
  'testtube.2': TestTubes,
  'cloud.sun.fill': CloudSun,
  'water.waves': Waves,
  tornado: Tornado,
  dna: Dna,
  'flask.fill': FlaskConical,
  'book.fill': BookOpen,
  'star.fill': Star,
  'sun.max.fill': Sun,
  'brain.head.profile': Brain,
  brain: Brain,
  'airplane': Rocket,
}

export function sfIcon(name: string | null | undefined): LucideIcon {
  return (name && SF[name]) || Atom
}

export const LEVEL_ICONS: LucideIcon[] = [Leaf, Lightbulb, Atom, Crown]
export const LEVEL_COLORS = ['var(--c-primary)', 'var(--c-info)', 'var(--c-secondary)', 'var(--c-coral)']
