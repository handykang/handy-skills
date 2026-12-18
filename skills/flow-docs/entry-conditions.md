# Entry conditions — who, when, where, what, and what if not

Every card can carry an `access` block that answers five questions about the screen. Together with the flow title (why the flow exists), they are the 5W1H of the screen: anyone reading the card knows who gets here, in which state, through which door, what they do, and what stops them.

| Field     | Question                                         | Shown as |
| --------- | ------------------------------------------------ | -------- |
| `who`     | Who can be on this screen?                       | chips    |
| `state`   | When — what must be true (account, data, flags)? | State    |
| `from`    | Where do they come from?                         | From     |
| `task`    | What do they do here?                            | Task     |
| `blocked` | What happens when the conditions are not met?    | If not   |

All five are optional. An empty field is shown as "not verified"; a card without `access` says "entry conditions not verified". That is better than a guess.

## Where to find each answer in code

Read the code of the screen and of the screens that lead to it. Write only what the code (or the running app) shows.

| Field     | Look at                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `who`     | Auth guards, role checks, middleware, layout wrappers that require a user type, menus that only render for one role                       |
| `state`   | Guards on data (status checks, ownership, "already submitted"), feature flags, required query params, steps that must be done first       |
| `from`    | Every `router.push` / `Link` / `href` / redirect that targets this path, menu and tab items, push-notification handlers, deep-link routes |
| `task`    | The main call to action and what it submits                                                                                               |
| `blocked` | Redirects, `notFound`, error or empty states, toasts, disabled or hidden buttons when a guard fails                                       |

Search for the route string (e.g. `"/quotes/"`) to find the incoming links. When the web and app code are separate, check both.

## How to write them

- **One or two plain sentences per field.** Say what the user experiences, not how the code is built. File and function names go in the card's `keywords`, not here.
- **Use the words on screen.** Quote button and menu labels as they appear (`「Sign in」`, `"Sign in"`), and name data states by the name the product shows (the status label, not the enum value).
- **Name the surface when it differs.** "Web: …, app: …" in one field, rather than two cards.
- **`who`** uses the project's audience keys from `meta.audiences` (e.g. guest / member / admin). List every audience that can reach the screen.
- **`state`** lists only what must hold for this screen — not the whole history of the user.
- **`from`** names the screen and the control: "the 「Request quote」 button on program detail", "push notification 'New bid'", "deep link /quotes/:id". Skip it when an incoming arrow on the canvas already says the same.
- **`task`** is the one thing the screen is for, as a verb phrase.
- **`blocked`** says where the user ends up and what they see: "redirects to /login and returns here after sign-in", "shows 'Quote closed' and hides the bid button".
- **Unsure → leave it out.** Do not fill a field from the screen title or from what the flow "probably" does.

Example:

```json
"access": {
  "who": ["member"],
  "state": "Signed in, and the quote is still open for bids.",
  "from": "The 「Bid」 button on quote detail, or the 'New quote' push notification.",
  "task": "Write a price and message and send the bid.",
  "blocked": "Signed out: goes to /login and comes back after sign-in. Closed quote: shows 'Bidding has ended' and hides the form."
}
```

## Keeping them true

- When a change touches a guard, a redirect, a menu entry or a link into a screen, update that card's `access` in the same PR.
- When a review of the docs finds a field that no longer matches the code, fix the field or empty it — never leave a known-wrong sentence.
- In PR mode, mention each changed entry condition in one line under `## Flow`.
