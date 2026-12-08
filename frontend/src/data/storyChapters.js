/**
 * src/data/storyChapters.js
 * ----------------------------------------------------
 * Maps scroll progress (0.0 -> 1.0) across the 192 frames
 * to synced story chapters overlaid on the left side.
 */

export const TOTAL_FRAMES = 192;

export const STORY_CHAPTERS = [
  {
    id: 'kitchen',
    badge: 'VIJAYAWADA PILOT • HOME KITCHEN',
    title: 'Homemade,\nNot Commercial.',
    subtitle:
      'Every meal is freshly cooked in a clean home kitchen only after you place your pre-order—zero leftovers, zero shortcuts.',
    start: 0.0,
    end: 0.23,
    showScrollCue: true,
  },
  {
    id: 'cooking',
    badge: 'STEP 01 • SLOW-SIMMERED TRADITION',
    title: 'Real Pappu,\nReal Tempering.',
    subtitle:
      'Hot clay-pot tomato dal, sizzling curry leaves, and fluffy Sona Masoori rice prepared by experienced home cooks.',
    start: 0.23,
    end: 0.49,
    showScrollCue: false,
  },
  {
    id: 'packing',
    badge: 'STEP 02 • HYGIENIC & ON-TIME',
    title: 'Sealed Warm\nFor Your Slot.',
    subtitle:
      'Order 60–90 minutes ahead. Grouped drops to your PG, hostel, or office keep delivery fast and meals affordable.',
    start: 0.49,
    end: 0.75,
    showScrollCue: false,
  },
  {
    id: 'reveal',
    badge: 'STEP 03 • READY TO SERVE',
    title: 'From Our Stove\nTo Your Bowl.',
    subtitle:
      'Explore today’s rotating Andhra homestyle menu below—crafted for students and working professionals.',
    start: 0.75,
    end: 1.01,
    showCta: true,
  },
];

