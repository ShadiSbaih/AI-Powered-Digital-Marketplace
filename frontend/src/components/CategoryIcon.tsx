import type { LucideIcon } from "lucide-react";
import {
  AudioLines,
  Aperture,
  BookOpen,
  Code2,
  Diamond,
  LayoutTemplate,
  NotebookPen,
  Palette,
  Shapes,
  Type,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "ui-kits": LayoutTemplate,
  "code-templates": Code2,
  icons: Shapes,
  illustrations: Palette,
  fonts: Type,
  ebooks: BookOpen,
  "notion-templates": NotebookPen,
  presets: Aperture,
  audio: AudioLines,
};

export function CategoryIcon({
  slug,
  ...props
}: {
  slug?: string;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = ICONS[slug ?? ""] ?? Diamond;
  return <Icon strokeWidth={1.75} {...props} />;
}
