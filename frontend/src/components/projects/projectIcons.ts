import {
  BookOpen,
  Cpu,
  Database,
  Layers,
  Palette,
  Rocket,
  Shield,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import type { ProjectIconName } from '../../types';

export const PROJECT_ICON_MAP: Record<ProjectIconName, LucideIcon> = {
  layers: Layers,
  shield: Shield,
  cpu: Cpu,
  palette: Palette,
  terminal: Terminal,
  database: Database,
  book: BookOpen,
  rocket: Rocket,
};
