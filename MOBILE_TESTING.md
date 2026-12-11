# WageBridge mobile layout checks

Use the Vercel preview for the pull request and check these viewport widths in a browser's responsive device mode or on physical phones:

- 320px (small phone)
- 375px (common phone)
- 430px (large phone)

## Screens to verify

- Overview: cards stay inside the viewport; quick actions and the Testnet notice remain readable.
- Employees: search and add-employee actions remain reachable; form fields fit the screen.
- Payroll: salary preview, period, asset and conversion-rate controls fit without page-level horizontal scrolling.
- Payment history: export action remains visible; the table intentionally scrolls horizontally inside its own table container so all columns remain readable and actionable.
- Settings: asset configuration, wallet connection and clear-data action fit the viewport.
- Navigation: the five dashboard sections remain available in the fixed bottom navigation.

## Expected behavior

- The page itself should not scroll horizontally at any of the listed widths.
- Only wide data tables may scroll horizontally, inside their own table container.
- The fixed bottom navigation must not cover page content; the main area reserves bottom padding for it.
- Desktop layout above 760px remains unchanged.

This checklist documents the manual responsive review to perform against the PR preview; it is not a claim that physical-device testing has already been completed.
