// The source tags a lead keeps: ?src= (our printed codes' short links) and the UTM tags. Apart from lead.ts so a
// page can read them without loading the phone check (libphonenumber) before it needs it.
export const TAG_NAMES = ['src', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
export type Tags = Partial<Record<(typeof TAG_NAMES)[number], string>>;
