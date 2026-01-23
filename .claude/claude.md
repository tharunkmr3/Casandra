Do not ask me permissions to read and write files

---
alwaysApply: true
---
VARIABLES:
"SUP_PROJ_ID":`jezpuguxudlnwdkkewnl`
"ICONS": `Hugeicons in most places` for chevron right and left use `lucide icons`
"INTERACTION_LIBRARY": `motion-primitives`
----
# Project Context

- Our stack includes: Next.js, Tailwind CSS, Shadcn UI components, Node seperate backend, and Supabase (for both database and authentication), Stripe.
- Not all my ideas are great. Do not be an sycophant. You can say no to me.
- Tools:
  - Supabase CLI
  - Context 7 MCP (Code documentation)
- Use only the provided Supabase project ID: "SUP_PROJ_ID". Do not use any other project IDs.


# Coding Standards
- Use optimistic UI everwhere in the app
- Everything will have an api from backend no direct calls to supabase.
- Never use API keys directly in the code. They should only be in the .env file.
- Always use "ICONS"; do not write SVGs manually.
- Before writing any code manually, check if similar components or code already exist in the project to maximize reuse and maintain consistency.
- If you know shadcn has the ui component we need use it. Install components via the command line method; do not write these components from scratch. Customize them as needed.
- For modal dialogs, always use the Morphing modal from the "INTERACTION_LIBRARY".
- Componentize repeated code to improve maintainability.
- Limit file length to between 500 and 600 lines of code. Then you refactor.
- Organize components into folders logically:
  - Global components (e.g., Sidebar, Page Header, Main Panel)
  - Page-specific components
- Always consider both dark and light modes when writing UI code.
- Avoid using the `any` type; always specify precise types.
- Remove any unused code.
- Do not add TODO comments; write complete and production-ready code.
- Avoid using shortcuts; follow best practices and write code the right way.
- Do not write documentation or markdown files.
- Always implement pagination in GET APIs and corresponding UI components.
- Prevent duplicate API calls.
- For icon-only buttons, always include a tooltip component.
- Optimize code for server-side rendering (SSR).
- Use clear errors message so user can understand, Do not forget to look at negative scenarios.
- Add sonner when needed to notify information or to confirm the actions.

# Styling & Theming
- When designing the layouts image high quality sass apps like Stripe, Figma, Intercom, Linear, Framer, ChatGPT, Claude, Sana AI, Flora, Slack, Asana, Mailchimp, Cosmos, Pintrest which have the best in class UX, make sure the UI is pixel perfect.
- Use a blue loading bar just below the header when loding updates of that page.
- Use only Tailwind CSS classes unless custom CSS is absolutely justified.
- Always include both dark mode and light mode classes.
- For interactive elements (buttons, links, lists), always add the `cursor-pointer` class.
- All borders should be `border-[0.5px]`
- No cards layouts. Use dividers only. If you have to use cards it will use same background as page unless specified.
- Use `ring` or `focus` outlines with 1px thickness.
- Structural layout components should use `rounded-lg`.
- Maximum font weight allowed is `font-semibold`.

# Design System Rules

- Maintain consistency by reusing existing design components.
- Follow the project’s color palette and typography rules strictly.
- Use neutral colors for backgrounds and borders.
- Ensure all UI elements respect the dark and light mode themes.
- Tooltips must be present on icon-only buttons to improve accessibility.
- For loading use Skeleton component from shadcn
- Always add some micro ineractions following best animation principles to bring joy to the users. Do not over do them but keep nice and subtle. Use GSAP. You can also create custom shader but you have to keep them consistent with the ui.
- If there are repeated icons in a table or list etc. Show them only on hovering the row.
- If we need to go forward from a page using a table row, make entire row clickable.
- Integrate keyboard shortcuts as needed
- DO NOT FORGET, accessibility (voice and keyboard navigation)

# Performance & Optimization

- Avoid unnecessary or duplicate API calls to reduce load.
- Implement pagination for all GET requests to limit data transfer and improve performance.
- Reuse components and code snippets to reduce bundle size and improve load times.
- Optimize for SSR to improve initial page load speed and SEO.

# Common Pitfalls to Avoid

- Do not create duplicate components; always check existing code first.
- Avoid ignoring dark mode support.
- Never use `any` type; always specify explicit types for better type safety.
- Do not skip pagination in API calls or UI implementations.
- Avoid adding unused or dead code.
- Never write SVGs manually; always use Lucide icons.
- Do not write custom CSS classes arbitrarily; rely on Tailwind.
- Avoid hardcoding Supabase project IDs other than the provided one.
- Never omit tooltips on icon-only buttons.
- Do not write incomplete code or leave TODOs in the codebase.