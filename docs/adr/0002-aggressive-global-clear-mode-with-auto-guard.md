# Aggressive Global Clear Mode Paired With Auto-Guard

We decided to apply **Liquid Glass** in **Clear Mode** aggressively across global websites (headers, navbars, cards, and containers) while making an automated **Auto-Guard** engine mandatory to preserve text contrast and scrolling performance.

## Considered Options

- **Adaptive Hybrid (light global baseline + per-site adapters)**: Safer against broken layouts and low contrast, but feels inconsistent on unadapted sites and delays the full macOS Golden Gate look.
- **Minimal & Safe (scrollbars, selection, tooltips only)**: Zero breakage risk, but fails the core goal of making the UI/UX carry deeply into websites and videos.
- **Pure Clear Mode without Auto-Guard**: Maximizes glass clarity visually, but degrades readability over complex media/text and risks severe GPU compositing lag on heavy DOM pages.
- **Aggressive Global Clear Mode + Auto-Guard (chosen)**: Delivers the maximum glass aesthetic universally while dynamically stepping up scrim opacity and clamping blur radius when contrast or frame budget drops, backed by a per-domain toggle (**Domain Override**) in the popup.

## Consequences

- Every injected site requires a lightweight `MutationObserver` and scoped contrast/compositor checks, making **Auto-Guard** a core architectural module rather than an optional polish step.
- Some heavily customized web apps may still need one-click **Domain Override** exclusion via the extension popup.
