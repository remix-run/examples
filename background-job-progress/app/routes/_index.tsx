import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import {
  Form,
  useActionData,
  useLoaderData,
  useNavigation,
  useRevalidator,
} from "@remix-run/react";
import { useEffect } from "react";

import { client, deleteTrial, readExport, sessions } from "~/export.server";

export const headers = () => ({ "Cache-Control": "private, no-store" });

export async function loader({ request }: LoaderFunctionArgs) {
  const session = await sessions.getSession(request.headers.get("Cookie"));
  const ticket = session.get("ticket");
  if (!ticket)
    return json({ status: "new", attempts: 0 }, { headers: headers() });

  try {
    const run = await readExport(ticket);
    return json(
      { status: run?.status ?? "ready", attempts: run?.attempts.length ?? 0 },
      { headers: headers() },
    );
  } catch {
    return json({ status: "unavailable", attempts: 0 }, { headers: headers() });
  }
}

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") throw new Response(null, { status: 405 });
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    throw new Response(null, { status: 403 });
  }
  const session = await sessions.getSession(request.headers.get("Cookie"));
  const ticket = session.get("ticket");
  const intent = (await request.formData()).get("intent");
  try {
    if (intent === "prepare" && !ticket) {
      const { id, token } = await client().trials.create();
      session.set("ticket", { id, token });
      return redirect("/", {
        headers: { "Set-Cookie": await sessions.commitSession(session) },
      });
    }
    if (intent === "start" && ticket) {
      // Reuse this key on a double click or if we lose the acknowledgement.
      await client(ticket).runs.create("worker-crash", {
        input: { rows: 200 },
        idempotencyKey: "export-" + ticket.id,
      });
      return redirect("/");
    }
    if (intent === "clear" && ticket) {
      await deleteTrial(ticket);
      return redirect("/", {
        headers: { "Set-Cookie": await sessions.destroySession(session) },
      });
    }
  } catch {
    return json("Could not confirm the request. Refresh to check its status.", {
      status: 503,
    });
  }
  throw new Response(null, { status: 400 });
}

export default function Export() {
  const { status, attempts } = useLoaderData<typeof loader>();
  const error = useActionData<typeof action>();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const pending = [
    "queued",
    "starting",
    "running",
    "retry_wait",
    "cancel_requested",
  ].includes(status);

  useEffect(() => {
    if (!pending || revalidator.state !== "idle") return;
    const timer = setTimeout(() => revalidator.revalidate(), 5000);
    return () => clearTimeout(timer);
  }, [pending, revalidator]);

  return (
    <main
      style={{ fontFamily: "system-ui", maxWidth: 520, margin: "4em auto" }}
    >
      <h1>Export a report</h1>
      <p>
        This example sends a fixed request for 200 sample rows to a free
        Primitive trial. The worker stops after writing the file, then retries.
        You can reload this page without starting over.
      </p>
      <p role="status">
        Status: {status}. Attempts: {attempts}.
      </p>
      {pending ? (
        <p>
          Refresh for progress. With JavaScript the page checks every five
          seconds.
        </p>
      ) : null}
      {status === "succeeded" ? <a href="/report.csv">Download CSV</a> : null}
      {status === "unavailable" ? (
        <p>
          Refresh to retry or delete the trial. Trials expire after one hour.
        </p>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      <Form method="post">
        <fieldset disabled={navigation.state !== "idle"}>
          <legend>Export controls</legend>
          {status === "new" ? (
            <button name="intent" value="prepare">
              Prepare free trial
            </button>
          ) : (
            <>
              {status === "ready" ? (
                <button name="intent" value="start">
                  Start export
                </button>
              ) : null}
              <button name="intent" value="clear">
                Delete trial
              </button>
            </>
          )}
        </fieldset>
      </Form>
    </main>
  );
}
