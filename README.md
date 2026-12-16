# Daily Briefing

A dependency-free first build of the Daily News Briefing PWA. It includes a responsive personalized briefing reader, editable preferences, saved stories, RSS aggregation, and a service worker shell.

## Run locally

Requires Node.js 20 or newer. No package installation is required.

```powershell
node server.mjs
```

Then open [http://localhost:4173](http://localhost:4173). Set `PORT` to use another local port. The server reads the selected RSS/Atom sources at `/api/briefing`; if a source is unavailable it returns the remaining feeds and shows the source status in the app.

## Public preview deployment

The included `render.yaml` is configured for a Render Node web service and health checks. Connecting the project to a Git repository and deploying the Blueprint creates a public `onrender.com` URL. Render's free service can sleep after inactivity, so the first visit may take longer; this is suitable for a preview, not dependable scheduled delivery. See [Render's free service limits](https://render.com/docs/free).

## Included in this build

- Responsive desktop and mobile layouts.
- Category selection, followed terms, optional excluded terms, region, and briefing time saved in this browser's local storage.
- Preference-aware category filtering and relevance ranking.
- RSS/Atom aggregation from BBC World, Business, and Science feeds and Google News India and AI/technology searches.
- Publisher/source links, publication times, duplicate URL removal, and saved stories.
- PWA manifest and service worker caching shell.
- Optional browser notification permission and a local reminder timer while the app is running.

## Current boundaries

- RSS descriptions are displayed as publisher excerpts; this build does not claim to generate AI summaries or conclusions.
- Preferences are local to this browser profile; there is no account or cross-device sync.
- The reminder is scheduled in the open page. Browsers may suspend it when the app is closed or the device sleeps. Reliable daily push requires a deployed scheduler, stored push subscriptions, and VAPID configuration.
- iPhone/iPad web push requires an installed Home Screen web app on iOS/iPadOS 16.4 or later. Localhost is useful for layout work, but production push needs HTTPS.
- Feeds and their availability/terms are controlled by publishers. RSS feeds may omit article text, and source access may fail on restricted networks.
- An AI provider and hosting account have not been chosen or configured. No package or dependency was installed.

## Next build phase

Choose a hosted backend and AI provider, then add durable user preferences, scheduled ingestion and summarization, delivery logs, and server-sent Web Push. The provider adapter should preserve the source URL with every generated summary and fall back to the publisher excerpt if generation fails.
