import { siteConfig } from '../site.config';
import { buildSectionLabels, type SectionLabelMap, sectionLabel } from './sections';

export const SITE_SECTION_LABELS: SectionLabelMap = buildSectionLabels(siteConfig.nav);

export function siteSectionLabel(section: string): string {
  return sectionLabel(section, SITE_SECTION_LABELS);
}
