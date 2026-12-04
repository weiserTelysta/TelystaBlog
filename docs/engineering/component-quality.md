# Component quality and Console engineering

The starting point is `61baddfe1663975f1f1cd2c4987b8549a5c63db5`. Public layout is evaluated against this build. Console's account and workspace redesign is evaluated separately. The [component register](component-register.md) lists the individual entries and their direct consumers.

## Reproduction and evidence

- `node scripts/inventory-components.mjs` emits the component inventory and resolved local import graph, including Astro frontmatter, processed scripts, dynamic imports, styles and both frontend entry points. Review transfers through runtime selectors, inline scripts, content and generated URLs separately. A missing static edge is a candidate for investigation.
- After the public build and both Worker tests, run `node scripts/capture-component-baseline.mjs .tmp/component-quality/<label>`. Captures use Chromium and WebKit at 1440, 900 and 390 pixels and await first-viewport image decoding. Console signs into isolated Miniflare data. To compare an older static build only, use `--public-only` with `TELYSTA_PRODUCTION_OUTPUT` and `TELYSTA_CAPTURE_COMMIT`. Public remote media is blocked for repeatability. Reader content is exercised separately using EPUB and pinned Kindle fixtures.
- Use `node scripts/measure-site.mjs dist .tmp/performance.json --verify-budgets` for the public performance gate. The capture report tracks Console transfer metrics separately. Chromium records decoded sizes, while WebKit's intercepted responses do not report useful transfer sizes. Authenticated Console screenshots reuse a session as the viewport changes.

Baseline checks passed for the build and 1,612 static HTML outputs, 1,421 sitemap URLs, the 40 public browser cases, all 43 Console Worker cases, all 11 Gateway cases and the 12 cold public performance visits. The initial Console Chromium login used 178,202 bytes of decoded JavaScript, 23,408 bytes of styles and 25,868 bytes of fonts at 1440 pixels, with a CLS of 0.0171.

## Dependency boundaries

```mermaid
flowchart LR
  Public[Astro public and compatibility routes] --> Views[Editorial screens and Astro components]
  Views --> Content[Git content, metadata and catalogue projection]
  Views --> Browser[Public interaction controllers]
  Lab[Design Lab preview] --> Views
  Lab --> Fixtures[Lab data and fonts]
  Browser --> Shared[Shared browser utilities and contracts]
  Console[Console Worker assets] --> Workspace[Console session, shell and views]
  Workspace --> Shared
  Workspace --> API[Console Worker API]
  API --> Data[D1 and R2]
  Browser --> Gateway[Library Gateway API]
  Gateway --> Shared
```

## Review checklist

For each graph row, inspect its responsibilities and cohesion, props and event contract, state ownership, side effects, disposal, dependency direction, CSS ownership, keyboard/accessibility semantics, cost to load, and testability. Use the following families to verify generated reachability against actual product behavior.

| Family | Contracts to trace and review |
| --- | --- |
| Shell, navigation, branding and footer | One navigation lifecycle per root. Native links remain usable without scripts. Retain the independent collapsed preference at each viewport, mobile logo activation, focus return, scoped themes, image branding and preference-aware motion. Also trace the compatibility layout and its still-served routes. |
| Section, filter, search and resource components | Identify which controls share the section index style and which own results or query state. Preserve each screen's headings, empty states, shortcut behavior, category semantics, thumbnail treatment and no-script routes. |
| Essays, Series and article components | Follow Markdown collection entries through metadata, summaries, grouping, Series order, listing, article heading, archive compatibility, TOC, discussion and related links. Check deep links, keyboard, long headings and translated text. |
| Gallery and other media components | Trace cover, flags, dimensions, intrinsic ratio and viewer activation from the actual data or static asset. Review lazy loading, fallback link, modal focus and repeated opening. |
| Library and ebook components | Trace published catalogue DTO through SSR cards, transformed search results, drawers and visible file actions; trace public and authorized APIs separately. Test filters, history, effective page, selection, errors, retry and Reader format isolation. |
| Console authentication and account | Trace real server permissions, localized form actions and validation, status announcements, session changes, role-specific navigation and independent asset packaging. |
| Console workspace and editor | Trace active view ownership, in-flight reads and writes, draft protection, focus, translated controls, list and editor state, media and visible feedback through local Worker data. |

### Baseline candidates

- Reader assigned loaded views directly before checking which request still owned the page. An old action completion also reset the shared busy state.
- Library wrote its URL before clamping the effective page, and the book detail parameter was used only at startup.
- Console assets were packaged independently but still used legacy appearance and eagerly bundled workspace tools into the first request. The workspace mixed request transport, session polling, navigation, view ownership and business rendering.
- Static scan reports some prototype components and Lab-only controls without a public importer. Keep them until runtime, configuration, historical tests and content consumers are checked.
