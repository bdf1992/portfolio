# Case study: a review of the live page, turned into fixes and checks

In December 2026 an outside reviewer used bdo.recd.stream. They clicked through every demo, read the JavaScript the page delivers, and ran the workflow runtime locally. The interactions worked and the console was clean. The gaps were in **evidence**, **labeling**, **keyboard use**, and one **behavioral regression** that the page reported as a success.

We reproduced each finding on our own code before changing it, then fixed it our own way. Where possible, a check now fails if the fix regresses: `node scripts/check-workflow.cjs` covers the runtime, and `python scripts/check-browser.py` covers the page in a real browser. Both run before every deploy.

## P1. Demos had no route to their proof

**Found.** The page linked the GitHub profile and Schematically, but not bounded-agents, its tests or its CI. A visitor who was impressed by a demo had to go looking.

**Reproduced.** There was no `bounded-agents` link anywhere in the page.

**Fix.** Every section now ends in a **What runs here** card with the same fields:
- **Executes**: what actually runs in the browser and what is scripted
- **Source**: links to the source
- **Checked by**: links to the tests
- **Related or Limits**: where the boundaries are

The workflow links `bounded-model.js` and its runtime tests. It labels bounded-agents as a *separate* Python reference implementation of the same pattern, because the browser runtime and the Python repo are different code.

**Check.** `check-browser.py` fails if any of the evidence links disappear.

## P2. HTTP and MCP panels looked like real integrations

**Found.** The editor, HTTP and MCP views all call one browser-side `checkWire` function. The transport panels only format its result.

**Reproduced.** In `demos.js`, `v-api` and `v-mcp` are strings built from the same local result.

**Fix.**
- The section is renamed **Connection policy** ("one rule · three presentations · local simulation").
- A label beside the controls says no request is sent and no MCP session is opened.
- The evidence card links the real transports: Schematically's MCP server, its API/MCP golden tests, and its QA gate.
- It also states the limits: a rule on a diagram, with no authentication and no real network.

## P3. The first visit and the overview made people work, and keyboard focus left the screen

**Found.**
- The page opened on an intro card floating in empty canvas.
- The overview shrank everything to unreadable size.
- Pressing Tab from the intro link sent focus to a graph control about 1,300px offscreen.

**Reproduced.** After one Tab, the focused control sat 1,160px left of the viewport, and overview section titles rendered at about 6px.

**Fix.**
- **Home view:** the intro now sits directly above the first workflow, so the opening view shows who I am and a working example together.
- **Semantic zoom:** when the camera is too far out to read, each section shows a large summary (what it is, plus one line on what to try). Clicking a summary opens that section.
- **Focus follows the keyboard:** a focused control that's offscreen brings its section into view. This only happens for keyboard focus, so mouse clicks never move the target out from under the pointer. Focus rings are visible everywhere, including on SVG graph nodes.
- **Section views** keep a minimum readable scale and pin under the toolbar. Tall sections continue below the fold instead of shrinking.

Fixing this turned up three more bugs, all fixed:
1. Moving the camera on focus during a mouse press swallowed the click.
2. Late-loading web fonts could reset the camera after a visitor had already moved it.
3. A summary click could be lost when the summary disappeared mid-click.

**Check.** `check-browser.py` presses Tab 40 times and fails if any focused control is offscreen. It also opens the overview and a section from its summary.

## P4. A revision made the workflow worse while the page called it a success

**Found.** After an unclear request hit the lookup limit, the authoring agent installed "hand off as soon as information is missing." Replayed, the reprint request that had *completed* now went straight to a person, and the monitor still reported that the limits held.

**Reproduced.** Running the actual runtime gave: reprint completed in 8 steps, then the revision was installed, then the reprint was handed off in 3 steps. Limits held: true.

**Fix.** This was the most important finding, so we changed the system rather than just the display:
- **Replay before install.** Each candidate revision is replayed in a sandbox against *every* sample request. A candidate is rejected if any request that completed would go to a person, or if nothing improves.
- **The first candidate**, "hand off early", is now **rejected and recorded**: the reprint request would go from completed to a person.
- **The second candidate**, "allow one lookup, then hand off", is installed. The unclear request reaches a person in 6 steps instead of 10, and nothing that worked gets worse.
- **Two separate judgments.** The monitor reports *limits held* and *usefulness* (regressed, improved, cheaper or costlier) as different badges, and shows the outcome change next to the step and lookup counts.

**Check.** `test/bounded-model.test.cjs` has the reviewer's sequence as a named counterexample test, plus a test that the replay rejects the regression and installs the safe candidate. `check-browser.py` checks that the replay table shows one rejected and one installed candidate.

## P5. Scripted authoring wasn't labeled where you see it

**Fix.** A label at the top of the builder says authoring decisions are scripted, and that the graph, approval stops, limits, run history and replay execute locally. The evidence card states the limit outright: paths come from a fixed catalog, so this doesn't show a model writing an arbitrary workflow. It also explains two design decisions: why lookups are bounded, and why revisions are replayed.

## P6. The validation panel looked live and had no units

**Fix.**
- The panel now reads *Saved report · bdos-design 0.1.0 · 2026-10-26*.
- Each check shows its plain-language meaning from the report.
- Values have units. A `1.04` against a bound of `1` reads "worst case 1.04× the required contrast (1.00 = just meets)"; other values read as contrast ratios.
- The evidence card says what the report covers (contrast and surface separation per compiled look) and what it doesn't: keyboard navigation, which is now checked separately, and this page's light-mode adjustment.

## P7. The professional work lacked status and consequence

**Fix.** "Work at Print Reach" is now a short case study:
- **Problem:** the work the system was built to take on
- **My part:** the decisions I owned, including choosing a constrained state machine over an open-ended agent
- **Constraint:** two identity systems, and sanitizing data before any model sees it
- **Status:** assistant in internal use; shared platform in design and delivery
- **Result:** the qualitative outcome
- **Shown here:** which demo illustrates the pattern

No private code, and no figures beyond what is already public.

## Polish

- **Title:** now says what the page is ("AI engineer · bounded agent workflows").
- **Share preview:** added Open Graph and Twitter preview tags with a 1200×630 image.
- **Contact:** the intro says what conversations are welcome.
- **Description:** the meta description no longer claims "production" for the demos. It now separates my work from this page's prototypes.
