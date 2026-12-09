# Dreamshooter Waitlist — Cloudflare Hosting & Deployment Guide

This guide explains how to host the **Dreamshooter** landing page, hidden admin dashboard, and waitlist backend on **Cloudflare Pages** with high-performance edge execution and KV storage.

---

## 📁 Project Structure

```
preview/
├── index.html                  # Public landing page (Home, How It Works, Features, FAQ, Waitlist)
├── admin.html                  # Dedicated hidden Admin Portal (passcode-protected)
├── favicon.svg                 # Vector camera lens & gold aperture favicon
├── og-image.png                # 1200x630 WhatsApp & social sharing preview card
├── wrangler.toml               # Cloudflare Pages configuration & KV bindings
├── deploy-cloudflare.bat       # 1-Click Windows deployment script
├── functions/
│   └── api/
│       └── waitlist.js         # Cloudflare Pages Function (REST API: POST, GET, DELETE)
└── CLOUDFLARE_DEPLOYMENT_GUIDE.md
```

---

## 🔒 Admin Access (100% Hidden from Normal Users)

Normal users will **never** see any Admin button anywhere on the public page.

### How to Access the Admin Portal:
1. **Dedicated Hidden URL**:
   `https://<your-project>.pages.dev/admin.html`
2. **Secret URL Hash**:
   `https://<your-project>.pages.dev/#admin`
3. **Secret Keyboard Shortcut**:
   Press **`Ctrl + Shift + A`** (or **`Cmd + Shift + A`** on Mac) anywhere on the landing page.
4. **Secret Logo Click**:
   Click the logo in the header 5 times in quick succession.

---

## 🔑 How to Change Your Admin Password

You have two easy ways to change your admin password:

### Method 1: Directly from the Admin Portal (Instant & No Code Required)
1. Unlock the admin portal at `/admin.html` or `/#admin`.
2. In the top toolbar, click the **"🔑 Change Passcode"** button.
3. Enter your current passcode, then type and confirm your new passcode.
4. It instantly updates in your Cloudflare KV edge database and browser storage!

### Method 2: Via `wrangler.toml` (Configuration-as-Code)
1. Open [`wrangler.toml`](file:///c:/files/NEST/shopoter/preview/wrangler.toml).
2. Under `[vars]`, change `ADMIN_PASSCODE` to your preferred password:
   ```toml
   [vars]
   ADMIN_PASSCODE = "YourNewSecurePasscode123"
   ```
3. Run `Deploy to Cloudflare.bat` (or run `npx wrangler pages deploy .`).

---

## 🚀 Deployment Methods

### Method 1: 1-Click Deployment with Wrangler CLI (Fastest)

1. Double-click **`Deploy to Cloudflare.bat`** (or run `deploy-cloudflare.bat` in a terminal).
2. It automatically executes:
   ```bash
   npx wrangler pages deploy . --project-name=dreamshooter-waitlist
   ```
3. Once deployed, Wrangler prints your live public URL:
   `https://dreamshooter-waitlist.pages.dev/`

---

### Method 2: Cloudflare Dashboard (Drag & Drop)

1. Log into your [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. On the left sidebar, click **Workers & Pages**.
3. Click **Create** > **Pages** tab > **Upload assets**.
4. Set the project name to `dreamshooter-waitlist`.
5. Drag and drop the folder containing `index.html`, `admin.html`, and `functions/` (e.g., the `preview` folder).
6. Click **Deploy site**.

---

## 🗄️ Cloudflare KV Edge Storage Binding

Your Cloudflare KV namespace is already configured in `wrangler.toml`:
```toml
[[kv_namespaces]]
binding = "WAITLIST_KV"
id = "47b9ae158a544fd395e3bd08ed4aad64"
preview_id = "47b9ae158a544fd395e3bd08ed4aad64"
```

Every waitlist submission is instantly stored in Cloudflare KV edge storage and viewable in your `/admin.html` portal.

---

## 📊 Admin Portal Features

- **Real-time KPI Cards**: Total applicants, Wedding Photographers percentage, Studios count, Latest signup time.
- **Instant Search & Category Filter**: Search by name, phone, email, or studio. Filter by photography category.
- **1-Click WhatsApp Connection**: Directly message applicants via prefilled WhatsApp Web links (`wa.me`).
- **CSV Export**: Export all waitlist entries to an Excel/Google Sheets compatible `.csv` file.
- **Passcode Management**: Update password directly with 1 click.
- **Delete / Manage**: Remove spam or test entries.
