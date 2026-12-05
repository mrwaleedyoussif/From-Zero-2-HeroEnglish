import {
  AudioLines,
  BookOpenText,
  ClipboardCheck,
  Ear,
  GraduationCap,
  Languages,
  LibraryBig,
  LineChart,
  type LucideIcon,
  PenLine,
  Repeat2,
  Sigma,
  Sprout,
  Target,
  Trophy,
} from "lucide-react";

/** An icon for each department, by its key. */
const ICONS: Record<string, LucideIcon> = {
  phonics: AudioLines,
  listeningSpeaking: Ear,
  shadowing: Repeat2,
  readingWriting: BookOpenText,
  languageUsage: Languages,
  handwriting: PenLine,
  ghars: Sprout,
  mcgrawHill: LibraryBig,
  mapTest: LineChart,
  nafs: ClipboardCheck,
  step: Target,
  ielts: GraduationCap,
  sat: Trophy,
  gat: Sigma,
};

export const departmentIcon = (key: string): LucideIcon => ICONS[key] ?? BookOpenText;
