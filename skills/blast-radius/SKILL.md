---
name: blast-radius
description: "Before shipping, find what a change can break outside its diff, and prove the one fact its safety rests on by running real code rather than writing prose. Use for \"/blast-radius\", \"what could this break?\", \"영향 범위\", \"이거 뭐 깨질 수 있어?\", or when reviewing a small diff that is hard to trust."
when: "Before shipping a change, when you need to know what it can break outside its diff (shared packages, API data, double renders, timing)."
disable-model-invocation: true
---

# Blast radius

Find what a change breaks somewhere else, before it ships.

Adapted from pstack `blast-radius` (MIT, see `LICENSE-pstack.txt`).

Listing callers is not the job; one grep does that. The job is finding the breakage grep does not show.

## Do not trust your own prose

A plausible impact analysis reads just as convincingly whether it is true or not. So do not hand back prose. Find the one or two facts the conclusion depends on and prove them by running code.

### How sure is it?

For each fact the safety depends on, go as far down this ladder as is cheap, and say where you stopped.

1. Asserted. Worth nothing on its own.
2. Pointed at a line. A real `file:line`, or the library's source.
3. Showed the bad case cannot happen. Followed the failure path step by step to where it is not reached.
4. Ran it. A script or test that calls the real code and fails loudly if the fact is wrong (the repo's test runner, or a scratch script).
5. Reproduced it in the running app.

Level 4 is usually one small script that imports the same library the app uses and calls exactly the function you are worried about.

## Steps

1. Read the change: the diff, the symbols added, changed and removed, and the behavior changes the diff does not show.
2. Find the one fact that makes it safe. Most risky-looking changes are safe because of a single fact; if it holds, most of the risk cases disappear at once. Spend the time here, not on a long list of "what ifs".
3. Look where grep stops. Places that are often missed:
   - Data that crosses a process boundary: API responses and DTOs, a backend in another repo, stored JSON, local storage, URLs and query strings people have bookmarked or shared.
   - Code rendered twice (mobile and desktop trees, server and client) or chosen at runtime by a flag or breakpoint.
   - Other apps in the same workspace that import the same package (a web app and a mobile app sharing schemas or utils).
   - Execution timing: effect cleanup, suspense boundaries, cache keys, retries, ordering between async calls.
   - Pinned library versions and local patches.
   - The repo's own list of easy-to-miss places, if it has one (a rule or doc); read it first.
4. Be honest about each risk: its real likelihood and real cost. Keep the risks you confirmed and list the ones you checked and removed separately. Cite real `file:line`; a search that found nothing is also an answer. Do not invent callers or APIs.
5. Prove the one fact: write a script or test that runs the real code, run it, and paste the result.
6. For a large or wide change, give two or three sub-agents the same question independently and merge their answers. Different attempts find different real bugs.

## Report

- **What it does.** What changed, including the parts that do not show.
- **The one safety fact.** The fact, the level reached, and the proof. If not proven, say "unproven".
- **Risks.** For each: how it breaks, `file:line`, likelihood and cost, how to check. Attach proof to the important ones.
- **Removed.** What you checked and why it is fine.
- **Before merging.** The cheapest test or reproduction that would catch a real bug, including the script you wrote.
