# WageBridge accessibility testing

This checklist covers keyboard and assistive-technology behavior added for issue #5. It complements automated checks; it is not a formal WCAG conformance audit.

## Keyboard smoke test
- Use Tab and Shift+Tab from the landing page. The skip link should become visible when focused.
- Activate the skip link. Focus should move to the main dashboard content.
- Open the sample workspace, then use the five navigation buttons with Tab and Enter/Space.
- After changing sections, focus should move to that section's heading so keyboard and screen-reader users know the new context.
- In Employees, open Add employee. Focus should move to Full name; Tab through every field and action.
- Submit an invalid employee form. Focus should move to the first invalid field and its error should be associated with that input.
- Cancel the form. Focus should return to the control that opened it.
- Search for a non-existent employee. The updated result count and no-results message should be announced.
- In Payment history and Employees, focus the table region and use arrow/scroll controls supported by the browser to inspect horizontally overflowing table content.
- Check that every visible button, link, input and select has a visible focus indicator.

## Assistive-technology semantics
- Main navigation has the accessible name "Main navigation"; the current item exposes `aria-current="page"`.
- Section headings are programmatically focusable for navigation context.
- Employee search result count is a polite, atomic live region.
- Form labels wrap their corresponding controls; validation messages are referenced by `aria-describedby` and invalid fields expose `aria-invalid`.
- Toast feedback and the sample workspace notice use status live regions.
- Data table column headers use `scope="col"`; the employee action column has an accessible label.

## Remaining limitations
- A full screen-reader matrix (NVDA, VoiceOver, TalkBack) and formal color-contrast audit have not yet been completed.
- Native browser confirmation dialogs are still used for destructive actions.
- Freighter's wallet extension UI is outside WageBridge's accessibility control and must be assessed separately.
- This document records a manual test plan; it does not claim that every assistive-technology combination has been physically verified.
