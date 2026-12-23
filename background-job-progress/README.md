# Background job progress and a private CSV download

A report takes longer than one request. Start it from a Remix form, leave the page and come back to the same export. A resource route serves the file after the worker finishes.

## Preview

[![Open in CodeSandbox](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/remix-run/examples/tree/main/background-job-progress)

## Example

Use Node.js 24.20 or later on the 24.x line and npm 11. From this directory run the following commands and open the local URL that Vite prints.

```sh
npm install
npm run dev
```

The page starts locally. **Prepare free trial** contacts the hosted Primitive Systems API. The trial lasts one hour and needs no account, key or payment. **Start export** requests 200 synthetic rows. Keep real data out of this example. If the free trial limit is reached, stop and try later.

1. Start an export and reload the page while it runs. With JavaScript enabled, [the index route](app/routes/_index.tsx) uses `useRevalidator` to check progress every five seconds while the job is pending. Without JavaScript, refresh manually.
2. The sample worker deliberately exits after writing the CSV on its first attempt. Look for two attempts and one download. Submitting the same export again uses the same idempotency key. The loader can find the run even if the original response never arrived.
3. Download the CSV. [The resource route](app/routes/report%5B.%5Dcsv.ts) looks up the current session's successful run on the server and checks the bytes against the file metadata. Opening `/report.csv` in a fresh private window should return 404.
4. Choose **Delete trial** to request cleanup and clear the session.

[Server-only session storage](app/export.server.ts) keeps the trial token out of the browser. Restarting the server loses this in-memory session. Use the example locally. A public service needs authentication, durable owner-scoped storage, a stable session secret, HTTPS cookies and rate limits. The demo's key covers one fixed export per trial. Use a separate durable key for each real export.

## Related Links

- [Sessions](https://v2.remix.run/docs/utils/sessions/)
- [Resource routes](https://v2.remix.run/docs/guides/resource-routes/)
- [useRevalidator](https://v2.remix.run/docs/hooks/use-revalidator/)
- [The hosted trial and cleanup](https://github.com/primitivesystemsdev/examples/blob/main/docs/hosted-export.md)

Primitive Systems contributed this example and operates the trial service.
