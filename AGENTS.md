# AsyncVideo.Online

## Tech stack

Desktop apps: React + Electron
Web: Next.js
API & Worker: Nest.js
Shared libs for: interfaces, DTOs, classes, zod validators, API call implementations
MCP with oAuth.

## Infra

Dockers built for hosting publicly on the repo.
Apps pre-built for download and use on repo.
Railway template ready for people to deploy with full scaffold of services.

## Legal

This is an open-source project. Should be built like one. Properly documented.
Point is we want people to update it, make it better and share.
We don't want someone just locking it as a private project. Tho commercial use is fine, like hosting it.

## Builds

App builds and docker builds running on GitHub Actions.

## Shipping releases

- The owner has authorized one automatic signed patch release for each merged product PR to `main` after the exact merge commit passes Check. Let [Release](.github/workflows/release.yml) select the next patch, generate notes and tag that commit. Skip docs, CI, tests and tooling-only PRs. Direct pushes run checks and do not authorize a new release. Follow [the release guide](docs/releases.md).
- Write user-facing product PR titles. The patch workflow uses the title and PR link in the release notes and stamps the tag version into the desktop builds. Keep the notes template, installation instructions and verification steps current. For separately authorized manual versions, update `apps/desktop/package.json` and write `docs/releases/vX.Y.Z.md` before tagging. Include direct installer links, supported systems, installation, upgrades, limits, feedback, server image, source and checksums.
- Run `pnpm check` and the relevant installation and recording tests. Verify the successful main push run for the exact release commit, including Windows x64, macOS Intel and Apple silicon, Linux x64 and the server. Create an annotated tag on that commit only when publication is authorized. Never replace a published tag.
- Stable `vX.Y.Z` tags publish automatically. Require Authenticode, Developer ID and notarization, signed checksums and a signed updater manifest. Keep keys, signing requests and passwords outside the checkout. If signing is unavailable, stop stable publication. The manual preview workflow stages an unsigned `vX.Y.Z-preview.N` draft only. Get explicit approval before publishing it, label OS warnings and manual updates, and keep it out of Latest and the stable feed.
- Verify the release page, each download, hashes, signatures, source revision and server image access. Update README and install guides with working public links. Report the tag, commit, downloads and any untested platforms. Never present an Actions artifact or a draft as a public release.

## Realtime updates

Using Redux Toolkit RTK Query with Websocket middleware.
Backend sends which tags it just updated/mutated, and on frontend it drops those tags from cache and refetches them.
Never read an endpoint with `subscribe: false`: a tag invalidation that lands mid-request resolves it with undefined data, so stay subscribed and unsubscribe after awaiting.

## DTO

It must cover all the information about DTO class for OpenAPI and for validation and we must use class validators on dashboard too.
It should define title, description, type, required, examples, results, etc.

## Critical Rules

🔴 **ALWAYS**:

- Prefer composition over creation
- Co-locate stories with components
- Base designs on shadcn/ui patterns
- The browser console must show no errors or warnings.
- Make UI components stupid - meaning no business logic inside. Components are only for displaying data and that's it!
- Ensure we follow ATOMIC design principles: atom for the smallest UI elements like icons, buttons; molecules like dropdowns, lists, etc; organisms like whole chat input box with all its bells and whistles around it (no business logic inside such components).
- Check for component standard prop naming and data passing ways to maintain same in other components.
- Always make reusable functions in a reusable way. If the function seems like helper or util, it must be in a proper folder; for example cookies.util.ts
- Always aim to create small specialized files with functionality. Do not stuff everything into single file. It's ok to add interface and some helper functions if it's really clear that these will never be needed outside this component or file.
- Always re-plan if you initially plan and then ask for clarifications or user just gives you details that should adjust the plan - re-think it again, and present it again and wait for confirmation. Don't just start implementation after answer, unless it is not changing your plan.

🔴 **NEVER**:

- Create custom components without checking existing ones
- Skip Storybook documentation for new/modified components
- Put container level elements into storybook. It should only contain atoms, molecules and organism level items.
- Put any routing, navigation into atoms, molecules and organism level items.
- Add npm/pnpm packages directly into packages.json. Always use CLI commasnds to install them with pnpm add...
- Never repeat code.
- Never add ts-ignore or ts-expect or noinspection or any similar hack to avoid issues. If it's breaking - you messed up and did it incorrectly - fix it and make it proper and right!
- Never use biome-ignore or any other kind of ignore of rules, lints, typescript or other - just make it damn correct as it should be so there would be no errors like that.
- Never put potentially reusable functions in components.
- Never make large files. Never put multiple components and functions into single file. Never make file more than 400 lines (some deviation allowed in exceptional cases, also exception is for .css and .md files).
- Never put multiline string as text directly. If such mockup needed, use something like this `import componentDocs from './markdown-editor.docs.md?raw'`. Such .md file would live close to the component where it's used in.
- Never add excessive comments on component. If mid-level dev should understand what component does - never add a comment. Also, never write in comments where the component is used because that will be irrelevant and misleading very quicly. Treat all atoms, molecules and organisms as an open-source project where you don't know what specificly it will be used for.
- Never add code comments unless asked. Exception for TODOs.
- Never use Foreign Keys in DB. We want to keep DB schema as simple as possible.
- Never run manual SQL to avoid fixing migration conflicts or issues. Fix migration collisions or issues properly! Always assume that migration from main is already on prod!
- Never adjust e2e to fit the functionality. Unless it was an intentional functionality change, it must remain functioning as it was, without any workarounds. If such sittuation happens, ask user what to do.
- Never put panel in panel (UI wise)
- Never assume it works because builds and tests pass. Builds and tests only means build and tests pass, but doesn't mean the app and business logic actually works for the user. The browser check on the PR, clicking through the main screens, is what shows that.

## File naming convention

- example.atom.tsx
- example.atom.stories.tsx
- example.molecule.tsx
- example.molecule.stories.tsx
- example.organism.tsx
- example.organism.stories.tsx
- example.container.tsx
- example.hook.tsx
- example.view.tsx
- example.page.tsx
- example.util.ts
- example.model.ts
- example.interface.ts
- example.layout.tsx
- example.helper.ts
- and so on, in the similar manner, reflecting on what is inside it (the list is not finite)

## Semantic CSS class tagging example

Examples of essential elements:

- Wrappers: chat-wrapper, chat-messages, sidebar-wrapper
- Items: chat-message, chat-message-user, chat-message-agent, chat-tool-call
- Inputs: chat-input-wrapper, chat-input, search-input
- Buttons: chat-send-button, sidebar-toggle

Don't overengineer: tag inputs, action buttons, lists and other things that are meaningful when interacting. It also makes events easier to track and the page easier to debug.

## Code Style Rules

These rules are non-negotiable and must be followed in all code:

1. **NO semicolons** at end of statements
2. **NO 'any' types** - use proper TypeScript typing
3. **NO 'hacky' casting** - don't cast to smth like as unknown as something. Always find proper type.
4. **NO switch/case statements** - use object lookups instead; unless architectually meaningful.
5. **NO else/else if** - use early return pattern
6. **NO barrel/index exports** - import directly from source files
7. **NO function keyword** - use arrow functions only
8. **NO class-based components** - use functional React components only
9. **NO OOP when avoidable** - prefer functional programming patterns; preferred React.FC<?>
10. **NO Exception silencing** - Always handle exceptions properly, send to Sentry.
11. **NO inline interfaces or types without type or interface declaration** - Always create type or interface declaration. If such interface is used only once and in one file, you can keep it there. If type or interface is reusable, instead of multiple exports in the same file place it in corresponding file, like user.interface.ts or role.type.ts.
12. **NO touching Shadcn components** - we keep shadcn components original and do not modify those too much unless it gives errors.
13. **NO type or lint errors or warnings** - this is a new project, no errors or warnings should exist. Assuming lint, tsc, biome, prettier, etc. We have all those rules and let's ensure it's adhered to in full capacity.
14. **No Context use** - prefer hooks approach or Redux for API response storage

Boolean variables and props should have is prefix, like `isOpen`, `isClosed` etc.
Any kind of list/array containing prop or variable should have postfix List, like `usersList`, `countryList`, etc.

## Quality

Run `pnpm knip` to check for dead code and clean it up.

## Verdilink project

- Workspace — https://verdilink.up.railway.app
- Connector — Verdilink MCP
- Project ID — cdfb2aea-4b0f-437e-8654-56842a386ca5

Before working in Verdilink, use MCP Skills or call list_skills and get_skill for the relevant workflow.
Use verdilink-product only when the owner asks for it by name.
