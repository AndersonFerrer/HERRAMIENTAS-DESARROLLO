/** Resolve one owned section; never retain a removed or foreign selection. */
export function resolveSectionId(
  requested: string,
  sections: ReadonlyArray<{ id: string }>,
): string {
  return sections.some((section) => section.id === requested)
    ? requested
    : sections[0]?.id ?? "";
}
