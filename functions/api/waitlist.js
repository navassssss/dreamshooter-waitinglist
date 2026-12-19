/**
 * Cloudflare Pages Function: /api/waitlist
 * Handles POST (waitlist submissions & passcode updates), GET, and DELETE (admin management)
 * Integrates with Cloudflare KV (bind as `WAITLIST_KV`)
 */

// Helper to send JSON responses with CORS headers
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-admin-key"
    }
  });
}

// Helper to resolve currently active admin passcode
async function getExpectedPasscode(context) {
  if (context.env && context.env.WAITLIST_KV) {
    try {
      const custom = await context.env.WAITLIST_KV.get("admin_passcode");
      if (custom && custom.trim()) return custom.trim();
    } catch (e) {}
  }
  if (context.env && context.env.ADMIN_PASSCODE && typeof context.env.ADMIN_PASSCODE === "string" && context.env.ADMIN_PASSCODE.trim()) {
    return context.env.ADMIN_PASSCODE.trim();
  }
  return "admin";
}

// Case-insensitive & phone-friendly passcode check
function isAuthorized(key, expected) {
  if (!key) return false;
  const k = key.trim().toLowerCase();
  const exp = (expected || "admin").trim().toLowerCase();
  return k === exp;
}

// OPTIONS pre-flight
export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

// POST: Add new waitlist registration OR update admin passcode
export async function onRequestPost(context) {
  try {
    const data = await context.request.json();

    // Passcode change action
    if (data.action === "change_passcode") {
      const expected = await getExpectedPasscode(context);
      if (!isAuthorized(data.currentKey, expected)) {
        return jsonResponse({ error: "Current passcode is incorrect." }, 401);
      }
      if (!data.newKey || data.newKey.trim().length < 4) {
        return jsonResponse({ error: "New passcode must be at least 4 characters long." }, 400);
      }
      if (context.env && context.env.WAITLIST_KV) {
        await context.env.WAITLIST_KV.put("admin_passcode", data.newKey.trim());
      }
      return jsonResponse({
        success: true,
        message: "Admin passcode changed successfully."
      });
    }

    // Waitlist submission action
    if (!data.name || !data.name.trim() || !data.whatsapp || !data.whatsapp.trim()) {
      return jsonResponse({ error: "Name and WhatsApp number are required fields." }, 400);
    }

    const id = data.id || `wl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      id,
      name: data.name.trim(),
      whatsapp: data.whatsapp.trim(),
      instagram: (data.instagram || "").trim(),
      email: (data.email || "").trim(),
      studio: (data.studio || "").trim(),
      category: data.category || "Wedding Photographer",
      createdAt: data.createdAt || new Date().toISOString()
    };

    // If Cloudflare KV is bound
    if (context.env && context.env.WAITLIST_KV) {
      const kv = context.env.WAITLIST_KV;
      await kv.put(`lead:${id}`, JSON.stringify(record));

      // Update index array and consolidated leads_all cache
      const [indexRaw, allRaw] = await Promise.all([
        kv.get("leads_index", { type: "json" }),
        kv.get("leads_all", { type: "json" })
      ]);
      const index = Array.isArray(indexRaw) ? indexRaw : [];
      index.unshift(id);

      const allLeads = Array.isArray(allRaw) ? allRaw : [];
      allLeads.unshift(record);

      await Promise.all([
        kv.put("leads_index", JSON.stringify(index)),
        kv.put("leads_all", JSON.stringify(allLeads))
      ]);
    }

    return jsonResponse({
      success: true,
      message: "Successfully joined the waitlist",
      entry: record
    }, 201);
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

// GET: Fetch all waitlist applicants (protected)
export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const key = (url.searchParams.get("key") || context.request.headers.get("x-admin-key") || "").trim();
    const expected = await getExpectedPasscode(context);

    if (!isAuthorized(key, expected)) {
      return jsonResponse({ error: "Unauthorized access. Invalid passcode." }, 401);
    }

    if (context.env && context.env.WAITLIST_KV) {
      const kv = context.env.WAITLIST_KV;
      const [allRaw, indexRaw] = await Promise.all([
        kv.get("leads_all", { type: "json" }),
        kv.get("leads_index", { type: "json" })
      ]);

      const allLeads = Array.isArray(allRaw) ? allRaw : [];
      const index = Array.isArray(indexRaw) ? indexRaw : [];

      const byId = new Map();
      for (const item of allLeads) {
        if (item && item.id) byId.set(item.id, item);
      }

      const missingIds = [];
      const seenMissing = new Set();
      for (const id of index) {
        if (id && !byId.has(id) && !seenMissing.has(id)) {
          seenMissing.add(id);
          missingIds.push(id);
        }
      }

      let syncedMore = false;
      if (missingIds.length > 0) {
        let fetched = [];
        try {
          // Bulk KV get (up to 100 keys per subrequest)
          for (let i = 0; i < missingIds.length; i += 100) {
            const chunkKeys = missingIds.slice(i, i + 100).map(id => `lead:${id}`);
            const resultMap = await kv.get(chunkKeys, { type: "json" });
            if (resultMap && typeof resultMap.forEach === "function") {
              resultMap.forEach((val) => {
                if (val && val.id) fetched.push(val);
              });
            }
          }
        } catch (bulkErr) {
          // Fallback: parallel single gets capped safely below 50-subrequest limit
          const batch = missingIds.slice(0, 35);
          const items = await Promise.all(batch.map(id => kv.get(`lead:${id}`, { type: "json" })));
          fetched = items.filter(item => item && item.id);
          syncedMore = missingIds.length > 35;
        }

        for (const item of fetched) {
          byId.set(item.id, item);
        }

        const ordered = [];
        const added = new Set();
        for (const id of index) {
          if (id && byId.has(id) && !added.has(id)) {
            ordered.push(byId.get(id));
            added.add(id);
          }
        }
        for (const [id, item] of byId.entries()) {
          if (!added.has(id)) {
            ordered.push(item);
            added.add(id);
          }
        }

        await kv.put("leads_all", JSON.stringify(ordered));
        return jsonResponse({ success: true, count: ordered.length, entries: ordered, syncedMore });
      }

      return jsonResponse({ success: true, count: allLeads.length, entries: allLeads });
    }

    // If KV not yet bound, return empty array with guide note
    return jsonResponse({
      success: true,
      entries: [],
      note: "Cloudflare KV namespace WAITLIST_KV not yet bound in Pages settings."
    });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}

// DELETE: Remove an applicant by ID
export async function onRequestDelete(context) {
  try {
    const url = new URL(context.request.url);
    const id = url.searchParams.get("id");
    const key = (url.searchParams.get("key") || context.request.headers.get("x-admin-key") || "").trim();
    const expected = await getExpectedPasscode(context);

    if (!isAuthorized(key, expected)) {
      return jsonResponse({ error: "Unauthorized." }, 401);
    }

    if (!id) {
      return jsonResponse({ error: "Applicant ID is required." }, 400);
    }

    if (context.env && context.env.WAITLIST_KV) {
      const kv = context.env.WAITLIST_KV;
      const [indexRaw, allRaw] = await Promise.all([
        kv.get("leads_index", { type: "json" }),
        kv.get("leads_all", { type: "json" })
      ]);
      const index = (Array.isArray(indexRaw) ? indexRaw : []).filter(x => x !== id);
      const allLeads = (Array.isArray(allRaw) ? allRaw : []).filter(item => item && item.id !== id);

      await Promise.all([
        kv.delete(`lead:${id}`),
        kv.put("leads_index", JSON.stringify(index)),
        kv.put("leads_all", JSON.stringify(allLeads))
      ]);
    }

    return jsonResponse({ success: true, deletedId: id });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}
