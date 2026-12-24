# Spec: interaction transitions

## 1. Why
We are recording a 60-second demo video. Switching pages, opening and closing sheets, and switching between Deals and Healthy all jump instantly and feel stiff. The goal is smooth and unobtrusive, not flashy.

## 2. User stories
- As someone watching the demo, I want to see what was tapped and how the page changed so that I can follow the main flow.
- As a user switching between Deals and Healthy, I want to see how the dishes are reordered instead of the whole page changing at once.

## 3. In scope
- **Deals ↔ Healthy (the priority):** the white slider under the switch moves to its new position, and dish cards move from their old positions to their new ones. "Save $X" and the crossed-out price fade out first (switching to Healthy) or fade in after the cards settle (switching to Deals). Other filters (cuisine, course, halal, protein) use the same reordering animation.
- **Bottom sheets** (dish details, rating, sharing): the background fades in and the sheet slides up from the bottom; on closing, it slides down. Tapping the background, tapping ✕ or dragging down from the top of the sheet all close it. Updating the sheet (adding to the list, tapping stars) no longer replays the opening animation or jumps back to the top.
- **Cooking mode:** slides in from the right and out to the right. The next step comes in from the right, the previous step from the left, and the progress bar changes smoothly.
- **Tap feedback:** every button shrinks to 0.97 when pressed. After tapping Share, the button shows "Sharing…" and is disabled to prevent repeated taps.
- **List appearance:** on first load, cards fade in and move up one after another, within 300ms in total. Photos fade in once loaded, and photos already loaded no longer flash.
- **Tab changes:** a 150ms fade (tabs are at the same level, so they do not slide sideways).
- The black menu bar at the bottom slides up only the first time it appears.

## 4. Out of scope
- Changes to business logic, data structures, interfaces or text (except "Sharing…", which is a loading state).
- Moving the filters into a bottom sheet (Daniel decided on 2026-12-11 to keep them in the red header).
- Launch animation, spring curves, and closing sheets with the phone's back gesture.
- Third-party libraries.

## 5. Rules and calculations
| Parameter | Value |
|---|---|
| Duration | 150 / 220 / 280ms, all set in `web/motion.css` |
| Easing | ease-out to enter, ease-in to leave |
| Staggered list | 200ms per item, up to 100ms of delay in total, ≤ 300ms overall |
| Drag to close | Closes after dragging more than 80px or on a fast downward swipe; otherwise springs back |
| Animated properties | transform and opacity only |
| "Reduce motion" is on | No movement or scaling; fades only |

## 6. Interface
No new pages or buttons. Sheets gain a small grey bar at the top (the drag handle).

## 7. Acceptance criteria (Daniel checks each one in the phone preview)
- [ ] Switching Deals ↔ Healthy on Today: the white slider moves across, cards move to their new positions, "Save $X" fades in or out, and the page does not flash.
- [ ] Tapping a dish photo slides the sheet up from the bottom; adding to the list does not make the sheet jump or replay its animation.
- [ ] The sheet closes in three ways (✕, tapping the background, dragging down) and slides down each time.
- [ ] List → Cook: the cooking page slides in from the right; Next and Back move in the correct direction; ✕ slides it out to the right; Done! → the rating sheet comes up from the bottom; tapping stars does not make it jump.
- [ ] Every button shrinks slightly when pressed; tapping Share repeatedly opens sharing only once.
- [ ] Tapping the plus no longer makes the bottom menu bar pop up again each time.
- [ ] After turning on iPhone Settings → Accessibility → Motion → Reduce Motion, only fades remain.

## 8. Data and privacy
No data involved.

## 9. Open questions
- None.
