// RULE: the bear's pictures and where each sits on the rig's 1024 px canvas — the table of SignInBear.kt (preview
// branch), which mobile-compose/tools/bear_layers.py prints from bear-brand's rig. The pictures are the app's own set
// (0.6 of the rig's pixels, WebP), each with its tint mask (`_tint`, the brand-blue pixels) and, for a step pose, its
// lens mask (`_lens`, the glass the light runs across). Nothing here is drawn differently from the app.

/** One layer: its picture's name (layers/bear_s1_<name>.webp) and its place and size on the 1024 px canvas */
export interface Spot {
  name: string
  x: number
  y: number
  w: number
  h: number
  /** Its tint mask's name, where it has the brand's blue */
  tint?: string
}

const spot = (name: string, x: number, y: number, w: number, h: number, tinted = false): Spot => ({
  name, x, y, w, h, tint: tinted ? `${name}_tint` : undefined,
})

// The zone shows the picture's columns MARGIN … 1024 − MARGIN and rows TOP … BOTTOM (the app's)
export const MARGIN = 30
export const TOP = 86
export const BOTTOM = 940
/** The bear's zone, wide as it is high by this */
export const BEAR_ASPECT = (1024 - 2 * MARGIN) / (BOTTOM - TOP)

export const BODY = spot('body', 79, 99, 852, 925, true)
export const ARMS = spot('arms_b', 90, 494, 844, 530, true)
export const NOSE = spot('nose', 454, 201, 85, 67)
export const GLASSES = spot('glasses', 354, 147, 301, 111, true)

/** The paws' way up to his eyes, six whole pictures shown in turn */
export const COVER_POSES: Spot[] = [
  spot('pose1', 105, 101, 826, 923, true),
  spot('pose2', 105, 101, 840, 923, true),
  spot('pose3', 106, 101, 873, 923, true),
  spot('pose4', 120, 101, 818, 923, true),
  spot('pose5', 87, 101, 862, 923, true),
  spot('pose6', 183, 95, 804, 929, true),
]

export type FaceName = 'open' | 'happy' | 'shock' | 'laugh'

/** A face: its patch (brows, mouth) and its two eyes */
export const FACES: Record<FaceName, { patch: Spot; eye0: Spot; eye1: Spot }> = {
  open: { patch: spot('open_patch', 281, 94, 448, 523, true), eye0: spot('open_eye0', 439, 198, 27, 38), eye1: spot('open_eye1', 543, 186, 29, 38) },
  happy: { patch: spot('happy_patch', 281, 97, 448, 520, true), eye0: spot('happy_eye0', 424, 214, 37, 25), eye1: spot('happy_eye1', 567, 203, 43, 20) },
  shock: { patch: spot('shock_patch', 283, 115, 446, 502, true), eye0: spot('shock_eye0', 463, 193, 21, 24), eye1: spot('shock_eye1', 542, 187, 21, 22) },
  laugh: { patch: spot('laugh_patch', 294, 115, 408, 502, true), eye0: spot('laugh_eye0', 426, 216, 36, 25), eye1: spot('laugh_eye1', 552, 188, 41, 23) },
}

/** His own pose's layers (what he needs to appear at all) */
export const OWN_LAYERS: Spot[] = [BODY, ARMS, NOSE, GLASSES, ...Object.values(FACES).flatMap((f) => [f.patch, f.eye0, f.eye1])]

/** A step pose's whole picture and its lens mask (none: no glasses) */
export interface Picture {
  spot: Spot
  lens?: Spot
}

const picture = (name: string, s: [number, number, number, number], l?: [number, number, number, number]): Picture => ({
  spot: spot(`p_${name}`, ...s, true),
  lens: l ? spot(`p_${name}_lens`, ...l) : undefined,
})

/** The step poses (the owner approved them 2026-12-21) */
export const PICTURES = {
  'lang-ar': picture('lang_ar', [73, 100, 884, 924], [357, 159, 292, 118]),
  'lang-en': picture('lang_en', [71, 92, 886, 932], [359, 152, 290, 117]),
  palette: picture('palette', [109, 103, 837, 921], [371, 163, 284, 118]),
  'text-small': picture('ts_none', [71, 94, 861, 930]),
  'text-reading': picture('ts_reading', [72, 99, 861, 925], [378, 166, 251, 95]),
  'text-reading-big': picture('ts_reading_big', [74, 100, 859, 924], [372, 159, 268, 123]),
  envelope: picture('envelope', [86, 106, 853, 918], [357, 174, 292, 111]),
  'sign-man': picture('sign_man', [98, 111, 894, 913], [357, 169, 283, 115]),
  'sign-woman': picture('sign_woman', [91, 107, 911, 917], [359, 166, 281, 116]),
  clip: picture('clip_pen1', [81, 103, 846, 921], [353, 185, 289, 119]),
  folder: picture('folder', [52, 91, 925, 933], [365, 152, 294, 121]),
  guest: picture('guest', [80, 95, 888, 929], [363, 201, 287, 131]),
  welcome: picture('welcome', [4, 99, 1020, 925], [357, 159, 290, 118]),
} satisfies Record<string, Picture>

/** A step pose's name; `own` is his own (arms crossed, his face and glasses live) */
export type BearPose = 'own' | keyof typeof PICTURES

/** What the bear feels (the app's moods) */
export type BearMood = 'idle' | 'watching' | 'pleased' | 'covering' | 'shocked' | 'delighted'

export function moodFace(m: BearMood): FaceName {
  switch (m) {
    case 'idle':
    case 'watching':
    case 'covering':
      return 'open'
    case 'pleased':
      return 'happy'
    case 'shocked':
      return 'shock'
    case 'delighted':
      return 'laugh'
  }
}

/** The pose drawn: the step's, except while he is shocked or laughs (his own faces); the welcome keeps its pose */
export function shownPose(pose: BearPose, mood: BearMood): BearPose {
  switch (mood) {
    case 'shocked':
      return 'own'
    case 'delighted':
      return pose === 'welcome' ? pose : 'own'
    case 'idle':
    case 'watching':
    case 'pleased':
    case 'covering':
      return pose
  }
}

// How far the eyes look, in the canvas's pixels; where the glasses slide when he is shocked, and their tilt
export const EYE_X = 9
export const EYE_Y = 5
export const SLIDE_Y = 34
export const SLIDE_TURN = -5

/** His blob's blue (the brand's panel), and a deeper one when the page is dark */
export const PANEL = '#036ECB'
export const PANEL_DARK = '#0B4F92'
/** The brand's blue, whose hue his pictures were drawn in */
export const BRAND = '#0A6FC2'
