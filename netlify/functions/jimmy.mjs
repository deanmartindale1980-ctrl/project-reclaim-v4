const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

// Existing Project Reclaim Jimmy Cloudflare Worker.
// This is a public Worker URL, not an API secret.
const JIMMY_WORKER_URL = "https://jimmy-v4.deanmartindale1980.workers.dev/";

export default async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("", { status: 204, headers: cors });
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Use POST." }), {
      status: 405,
      headers: cors
    });
  }

  try {
    const body = await request.json();
    const messages = Array.isArray(body.messages) ? body.messages.slice(-20) : [];

    // V4 sends an OpenAI-style messages array. The existing Cloudflare
    // Worker expects { message, history }, so adapt the payload here.
    const lastUserIndex = messages.map(m => m?.role).lastIndexOf("user");
    if (lastUserIndex < 0) {
      return new Response(JSON.stringify({ error: "Please send Jimmy a message." }), {
        status: 400,
        headers: cors
      });
    }

    const currentMessage = String(messages[lastUserIndex]?.content || "").trim().slice(0, 4000);
    if (!currentMessage) {
      return new Response(JSON.stringify({ error: "Please send Jimmy a message." }), {
        status: 400,
        headers: cors
      });
    }

    const history = messages.slice(0, lastUserIndex)
      .filter(m => m && (m.role === "user" || m.role === "assistant"))
      .map(m => ({
        role: m.role,
        content: String(m.content || "").slice(0, 4000)
      }))
      .slice(-10);

    const upstream = await fetch(JIMMY_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: currentMessage, history })
    });

    const result = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      return new Response(JSON.stringify({
        error: result.error || result.details || `Jimmy's Cloudflare service returned ${upstream.status}.`
      }), {
        status: 502,
        headers: cors
      });
    }

    if (!result.reply) {
      return new Response(JSON.stringify({ error: "Jimmy's Cloudflare service returned an empty reply." }), {
        status: 502,
        headers: cors
      });
    }

    return new Response(JSON.stringify({ reply: result.reply }), {
      status: 200,
      headers: cors
    });
  } catch (error) {
    return new Response(JSON.stringify({
      error: "Jimmy couldn't connect to Cloudflare just now. Please try again."
    }), {
      status: 500,
      headers: cors
    });
  }
};


