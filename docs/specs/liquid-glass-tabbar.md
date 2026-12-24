# Spec: Liquid Glass bottom tab bar

## 1. Why
Daniel wants the Liquid Glass look of iOS 26, but only where it belongs most: the bottom tab bar. Apple's HIG also says to use Liquid Glass only for the navigation and control layer that floats above content, to use it sparingly and to keep it out of the content layer.

## 2. User stories
- As a user, when I scroll through dishes I can faintly see them pass under the tab bar. It feels light and polished, and the tab labels are always readable.

## 3. In scope
- Turn the bottom tab bar into a floating capsule with 16px on each side, a small gap above the bottom safe area and rounded ends.
- Glass effect: translucent white + `backdrop-filter` blur and extra saturation + a thin highlight along the top edge + a soft shadow.
- Mark the current tab with a "lens" background that slides (with a slight bounce) when the tab changes.
- Make the tab bar monochrome: selected = dark text + lens, not selected = grey text. The badge stays red.
- Add a fade at the bottom (scroll edge), so content becomes lighter behind the tab bar and the labels stay readable.
- Move the menu summary bar up so that it sits just above the capsule.

## 4. Out of scope
- Glass anywhere else (cards, header, dialogs or summary bar).
- Real refraction or lens distortion (this needs an SVG filter inside backdrop-filter, which Safari does not support).
- Shrinking the tab bar on scroll (in the HIG this is for tab bars with an accessory; we can reconsider it if the summary bar becomes one).
- Dark mode.

## 5. Rules and calculations
Apple has not published the blur radius, opacity or other values for Liquid Glass. The `--glass-*` values in `web/tokens.css` are our own.

| Case | Expected result |
|---|---|
| Browser supports backdrop-filter | Translucent, blurred glass |
| Browser does not support backdrop-filter | An almost opaque white capsule with the same shape |
| "Reduce transparency" is on (only Chrome/Edge can detect it; iOS Safari cannot) | Opaque white, no blur |
| "Increase contrast" is on (prefers-contrast: more) | White background + dark outline; unselected labels are dark too |
| "Reduce motion" is on | The lens does not slide, and buttons do not shrink when pressed |

## 6. Interface
See the screenshots in the PR. Only `web/index.html` (adds the lens element), `web/styles.css` and `web/tokens.css` change.

## 7. Acceptance criteria (Daniel checks each one in the phone preview)
- [ ] The bottom tab bar is a floating capsule. Colour from dish photos shows through as they scroll past, but Today, This week, List and Me stay readable.
- [ ] Tapping a tab slides the dark lens to it, and the button shrinks slightly while pressed.
- [ ] After adding a dish, the menu summary bar is above the capsule and does not overlap it.
- [ ] The List badge is still a red number.
- [ ] Cards, header and dialogs have no glass effect.
- [ ] After turning on iPhone Settings → Accessibility → Display & Text Size → Increase Contrast, the tab bar becomes opaque with an outline.

## 8. Data and privacy
None. This only changes styles.

## 9. Open questions
- Should the selected colour be dark (the HIG recommends a monochrome tab bar over colourful content) or tomato red? It is one line to change: `.tabs button.active`.
