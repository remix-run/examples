import type { LoaderFunctionArgs } from "@remix-run/node";

import { client, readExport, sessions } from "~/export.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const session = await sessions.getSession(request.headers.get("Cookie"));
  const ticket = session.get("ticket");
  if (!ticket) throw new Response(null, { status: 404 });

  // Never accept a run or file ID from the URL.
  const run = await readExport(ticket);
  const file = run?.artifacts.find((item) => item.name === "report.csv");
  if (run?.status !== "succeeded" || !file) {
    throw new Response(null, { status: 404 });
  }
  const bytes = await client(ticket).artifacts.downloadVerified(file);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="report.csv"',
      "Content-Type": "text/csv",
    },
  });
}
