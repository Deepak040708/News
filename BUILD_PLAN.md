# Daily News Briefing — Build Plan

## Recommendation

Build the first release as an installable Progressive Web App (PWA). It can serve Android, desktop, and iPhone from one codebase, gives us a complete briefing reader, and supports web push without requiring app store accounts. This is the fastest low-cost route to a usable MVP. It does require a hosted HTTPS origin and a small backend for scheduled delivery; a static-only site cannot reliably send a briefing at a chosen time.

### Proposed architecture

- **Client:** TypeScript web app with responsive layouts, a PWA manifest, and a service worker. Screens: onboarding for categories, followed topics/keywords, optional exclusions, and briefing time; today's personalized briefing; category/story detail/source links; and editable preferences.
- **News ingestion:** Start with a curated set of publisher RSS/Atom feeds and optionally GDELT as a discovery source. Normalize title, publisher, canonical URL, publication time, excerpt, and category. Deduplicate by canonical URL and normalized headline. Keep source links visible on every story.
- **Briefing pipeline:** Scheduled server job fetches feeds, filters stories by selected categories, followed topics/keywords, and optional exclusions, then ranks by relevance, recency, and source quality before grouping related coverage and generating source-backed summaries. Preferences affect both the in-app briefing and the notification. Store the original metadata alongside each generated summary. If the AI provider is unavailable, retain a concise excerpt/headline and mark it as an extractive fallback rather than inventing a summary.
- **Storage and scheduling:** PostgreSQL for user preferences, subscriptions, stories, summaries, and delivery records; scheduled backend job for ingestion and briefing generation; separate delivery job at each user's configured local time. Store an IANA time zone (default `Asia/Kolkata`) and handle daylight-saving changes.
- **Push:** Browser Push API + service worker + VAPID keys. Store each user's push subscription securely, send a short notification with a link into the briefing, and provide a test-notification action. The full briefing belongs in the app; OS notification length and expansion differ by device.
- **Operational safeguards:** Secrets stay server-side. Use retries, idempotent jobs, per-source fetch limits, unsubscribe/delete controls, and delivery logs. Summaries must cite the publisher and link to original coverage; cluster multiple sources instead of implying independent corroboration when there is only one.
- **Personalization model:** Store category choices, followed topics/keywords, optional excluded terms, and region preferences per user. Begin with transparent keyword/topic matching and simple relevance scoring; keep the scoring logic replaceable. Advanced source controls and recommendation learning are outside the first release.

### Technology choices to confirm

| Area | Recommendation | Trade-off |
| --- | --- | --- |
| App framework | Next.js + TypeScript PWA | Familiar web stack; iOS push only works for an installed Home Screen web app on supported iOS/iPadOS versions. |
| Database/backend | Supabase Postgres + scheduled Edge Functions (or equivalent managed Postgres/worker) | Low setup and a useful free starting tier; free quotas and sleep/availability rules can change, so production reliability may require a paid plan. |
| News sources | Publisher RSS/Atom feeds first; GDELT optionally for discovery | RSS is transparent and usually keyless, but publisher coverage and feed terms vary. GDELT is broad discovery, not a guarantee of authoritative or complete coverage. Region and interest filtering is applied after ingestion. |
| Summarization | Provider adapter with a local Ollama option for development and a hosted API configured by the operator for deployment | Hosted inference generally has usage limits/costs; free tiers can change. Do not promise permanently free, reliable daily AI. Keep an extractive fallback. |
| Notifications | Standards-based Web Push with VAPID | No app store needed, but permission, installation, browser support, and OS settings are user-controlled. Push is best effort, not an alarm-clock guarantee. |

The implementation will keep news sources, summarization providers, storage, and push delivery behind small interfaces so they can be replaced without redesigning the product.

## Feasibility and platform limits

- **Android and desktop:** Installed or browser-based web apps can receive Web Push in supported browsers after the user grants permission. Delivery still depends on browser/OS settings and network availability.
- **iPhone/iPad:** Web Push is available to Home Screen web apps on iOS/iPadOS 16.4 or later. The user must add the app to the Home Screen and explicitly grant notification permission from the installed web app. A normal Safari tab is not sufficient for push.
- **Notification content:** Mobile operating systems control truncation and expansion. The app can send a concise headline and link, but cannot guarantee that five full category summaries fit in one notification. The complete categorized briefing will be one tap away.
- **Scheduling:** A backend scheduler is necessary; browser timers and local device scheduling are not reliable for unattended daily generation and delivery. Exact delivery time cannot be guaranteed by push networks.
- **Content and accuracy:** Publisher feeds, excerpts, and article links have different terms and availability. We should store metadata and short generated summaries, not republish full articles. Each summary must remain tied to its source URLs, and confidence or source-count language must be conservative.

## Build phases

1. **Foundation:** Confirm PWA scope and source/AI choices, set up app structure, database schema (including user interests and exclusions), environment configuration, and responsive shell.
2. **Preferences and briefing experience:** Build onboarding and editable category/topic/keyword/region preferences, then category/story views, source attribution, and personalized sample data.
3. **News pipeline:** Add feed adapters, normalization, deduplication, categorization, preference filtering, relevance ranking, summary provider interface, and safe fallback behavior.
4. **Daily automation:** Add scheduled ingestion/generation, user time zone and preferred time, delivery idempotency, and logs.
5. **Push notifications:** Add opt-in flow, subscription lifecycle, service worker notification handling, test send, and deep links to the briefing.
6. **Hardening and handoff:** Verify responsive/accessibility behavior, error handling, source transparency, retention controls, and deployment instructions; document required secrets and hosting setup.

## Decisions needed before implementation

This PRD does not specify target platform, preferred AI provider, hosting account, or news publishers. The plan assumes a PWA, a configurable summarizer with a no-cost local development option, RSS-first ingestion, and simple transparent preference matching in the MVP. Basic category/topic/keyword personalization is in MVP scope; advanced custom controls and learned recommendations remain future work. Before coding, approve this architecture or specify a native iOS/Android target and any preferred providers. No packages or external services have been installed or configured.

## References

- [Apple: Web Push for web apps](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)
- [WebKit: Web Push for Home Screen web apps on iOS/iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [MDN: Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)
- [GDELT Project: DOC 2.0 API announcement](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/)
