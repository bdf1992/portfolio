# portfolio

Brandon Freeman's portfolio, live at https://bdo.recd.stream.

One pan-and-zoom canvas with four small demos, each running in the browser on invented data. Every section ends in a
"What runs here" card that says what executes in the page, what is scripted or saved, and links its source and tests.

1. **Example workflow**: a bounded support agent uses model decisions, exact logic and human review. Includes a short
   case study of the Print Reach system it models. Related Python reference implementation:
   [bounded-agents](https://github.com/bdf1992/bounded-agents).
2. **Example workflow generation**: a bounded authoring agent builds the flow in #1, monitors it, and proposes revisions.
   A revision installs only after a sandbox replay of every sample request shows nothing that completed gets worse;
   the monitor reports "limits held" and "usefulness" separately. Authoring decisions are scripted; execution is local.
3. **Connection policy**: one browser-side rule presented as an editor, an HTTP response and an MCP result (a labeled
   local simulation), linked to [Schematically](https://github.com/bdf1992/schematically)'s real transports and parity tests.
4. **Generative UI**: picking a look changes this page. Compiler output and the contrast report are saved output from
   private bdos-design, labeled with version, date, units and coverage.

Plain HTML, CSS and JavaScript; no build step, no backend. To run it locally:

```
python -m http.server 8000
```

The site opens on the canvas with the intro and first workflow in view; narrow screens open in reading view. Zoomed
out, sections show readable summaries; keyboard focus moves the camera so a focused control is never offscreen. Link directly to the
workflow at https://bdo.recd.stream/#r2. Prior usage estimates have been removed from the work example.

`bounded-model.js` owns path definitions, execution, parent tool budgets and monitoring.
`demos.js` binds demo1; `workflow-view.js` binds demo2 to the same workspace instance.
Earlier reprint and intake models were retired when this shared model replaced them.
Run the bounded routine check with:

```
node scripts/check-workflow.cjs
```

`verification-policy.json` fixes the case/time budget and complete model coverage scope. The runner
retains source/test hashes, Node identity, count, coverage and elapsed time under ignored `verification/`.
Browser behavior is checked by `python scripts/check-browser.py` (Playwright): no console errors, 40 Tab stops all on
screen, overview summaries, the revision replay, and every evidence link. No UI line-coverage percentage is claimed.

[`docs/review-case-study.md`](docs/review-case-study.md) records an external review of the live page and what changed.

Hosted on Cloudflare Pages. Every push to `main` deploys through `.github/workflows/deploy.yml`: it runs the
workflow check, stages only the public HTML, CSS, JS and `looks/` assets, and runs `wrangler pages deploy`.
It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (a token with Cloudflare Pages: Edit) and
`CLOUDFLARE_ACCOUNT_ID`. Tests, verification artifacts, Git metadata and private files never reach the upload.
