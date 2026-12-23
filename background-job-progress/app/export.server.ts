import { randomUUID } from "node:crypto";

import { Jobs, JobsError } from "@primitivesystemsdev/sdk";
import { createMemorySessionStorage } from "@remix-run/node";

// Keep the trial token on this server. A browser receives only a session ID.
type Ticket = { id: string; token: string };
export const sessions = createMemorySessionStorage<{ ticket: Ticket }>({
  cookie: {
    name: "export-session",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 3600,
    secrets: [randomUUID()],
  },
});

export function client(ticket?: Ticket) {
  return new Jobs({
    baseUrl: "https://primitivesystems.dev",
    apiKey: ticket?.token,
    retries: 0,
  });
}

// Each trial belongs to one session and has only one logical export.
export async function readExport(ticket: Ticket) {
  const trial = await client(ticket).trials.get(ticket.id);
  return trial.runs[0];
}

// A previous delete may have succeeded even if we missed the reply.
export async function deleteTrial(ticket: Ticket) {
  try {
    await client(ticket).trials.delete(ticket.id);
  } catch (error) {
    if (!(error instanceof JobsError && error.code === "trial_expired")) {
      throw error;
    }
  }
}
