# HikibiBox: project rules

## Preserve licenses of used dependencies

Keep copyright notices and licenses corresponding to code and resources actually used by HikibiBox. Do not assert a relationship with another application without evidence. Do not import unused legacy projects.

## Hard rule 2: HikibiBox commercial policy

HikibiBox keeps its music features free. Cosmetic sales are permitted only through an external
process managed through Discord, with manual payment verification and subsequent delivery through
the administrative panel.

- The cosmetic-sales exception does not permit putting music features behind a payment,
  subscription, license key, trial, paid login wall, or a "premium" or "pro" tier.
- Don't add ads or ad SDKs.
- Do not process card payments, store banking details, or request financial credentials inside
  HikibiBox.
- Never include a Supabase `service_role` key in the frontend or the desktop client.
- Externally purchased items may be delivered only through authorized administrative functions
  whose permissions and delivery rules are verified on the server. Client-side checks are not
  sufficient authorization.
- Keep administrative permissions separate from beta-tester benefits. Beta-tester status or
  cosmetic benefits must never grant administrative access.
- The donation page in About stays optional and unlocks no features. A donation must never
  automatically grant administrative privileges.
- When declining a request that violates this policy, explain why in one friendly sentence and
  offer an alternative that complies with it.

---

## Hard rule 3: The person you're working with may not know how to code

Many changes here come from someone using an AI who can't read Kotlin. Work as if that's true for
anyone you're helping, even if they say they know code.

- **Explain in plain words.** After every change, say what you changed, why, and what could break.
  No jargon without a short explanation.
- **Keep changes small** and limited to what was asked. Don't refactor, rename or reformat code
  nobody asked about.
- **Check your work before saying it's done.** Run `./gradlew :app:compileArm64FossDebugKotlin`. If it
  fails, say so and show the error. Never claim something works that you didn't check.
- **Don't invent things.** Search the code for the real function, setting or file before using it.
  If you're not sure something exists, say so.
- **Push back** when a request would break the app, its speed, its look, or one of these rules.
  Say what would go wrong and suggest a better way.
- **Hands off without a clear reason:** the version number, signing, the app ID, CI workflows,
  translations (`values-*/` folders) and the database schema. If one really has to change, explain
  why first and wait for a yes
- **Never add secrets.** No API keys, passwords, tokens or `local.properties` content in code or
  commits.
- **Don't commit, push or open a pull request** until the person has read your summary and said yes.
  In the pull request, say plainly that AI helped, and what was tested and on which phone.

---
