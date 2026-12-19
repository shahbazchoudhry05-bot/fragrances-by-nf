FRAGRANCES BY NF — CONNECTED STORE PACKAGE
========================================

WHAT THIS PACKAGE INCLUDES
- Responsive storefront and cart
- Supabase-backed product catalogue
- Public Cash on Delivery checkout using a server-side database function
- Supabase Auth admin login (no hard-coded demo password)
- Admin order list, order status updates and CSV export
- Admin product add/edit/delete
- Row Level Security policies and starter products
- Vercel-ready static website files

IMPORTANT STATUS
This package is prepared for your Supabase project, but it is NOT yet deployed and cannot receive live orders until you complete the dashboard steps below. Do not advertise the store as live before testing it.

STEP 1 — CONFIGURE THE PUBLIC KEY
The Project URL and Publishable Key you supplied are already entered in supabase-config.js. Verify them in your Supabase dashboard before deployment.
The Project URL is https://fxjzshoeomrjqfkcracj.supabase.co.
Never put an sb_secret_... key, service_role key, database password or other secret in this file, HTML, JavaScript, GitHub or Vercel public environment variables.

STEP 2 — CREATE DATABASE
1. Supabase Dashboard > SQL Editor > New query.
2. Open SUPABASE_SETUP.sql, copy all of it and run it.
3. Confirm the query completes successfully. It creates tables, RLS policies, the secure checkout function and sample products.
4. Then open SUPABASE_SETTINGS_UPGRADE.sql, copy all of it into a NEW SQL Editor query, and Run it once. This adds database-backed Store Settings.

STEP 3 — CREATE ADMIN LOGIN
1. Supabase Dashboard > Authentication > Users > Add user.
2. Create an email/password that only you control.
3. Copy the user's UUID.
4. SQL Editor > New query; replace UUID below and run:
   insert into public.admin_users(user_id) values ('YOUR-AUTH-USER-UUID');
5. Admin login on the website uses that email and password.
Do not share the admin password in chat.

STEP 4 — TEST BEFORE DEPLOYMENT
For local testing, run a static server in this folder (for example VS Code Live Server) and open the local URL. Do not rely on double-clicking index.html if your browser blocks module/network behavior. Check:
- Products load from Supabase.
- A test COD order is placed and appears in Admin > Orders.
- Admin login works only for the UUID added to admin_users.
- Product changes persist after refresh.
- Order status changes persist.
Delete test orders before public launch.

STEP 5 — FREE HOSTING WITH VERCEL
1. Create/sign in to GitHub and make a private repository.
2. Upload all files in this folder (index.html, style.css, app.js, supabase-config.js, SUPABASE_SETUP.sql, README.txt).
3. Sign in to Vercel with GitHub > Add New > Project > import that repository.
4. Framework Preset: Other. Build Command: leave blank. Output Directory: . (or leave default if Vercel detects static files). Deploy.
5. Vercel gives you a free *.vercel.app address.
6. In Supabase Dashboard > Authentication > URL Configuration, set Site URL to your Vercel URL and add that URL under Redirect URLs if requested.

REMAINING STORE DETAILS
- WhatsApp is intentionally left blank. Later, enter the number in international digits (for example 923001234567) under Admin > Store settings and save; the storefront WhatsApp button will update automatically.
- Store name, WhatsApp number and free-delivery threshold are stored in Supabase after you run SUPABASE_SETTINGS_UPGRADE.sql.
- Add your real product photos and descriptions in Admin > Products.
- The current storefront accepts Cash on Delivery only. JazzCash/Easypaisa/card payments are not configured.
- Supabase free-tier limits and availability are controlled by Supabase; monitor project usage and backups.

SECURITY
The browser uses only the Publishable Key. RLS protects admin data. Checkout totals and prices are recalculated in the database function. Never expose the Secret/Service Role key. Since a Secret Key was pasted into chat earlier, ensure it was revoked/rotated in Supabase before launch.


ORDER HISTORY / TRACKING UPGRADE
1. Run ORDERS_TRACKING_UPGRADE.sql in Supabase SQL Editor.
2. Ensure your existing Supabase project URL and anon/publishable key remain in supabase-config.js.
3. Deploy all files to the same GitHub repository connected to Vercel.
4. Admin Panel > Orders & Sales displays orders, payment proof, totals, statuses and tracking numbers.
5. Customers can use Track Order with the full order UUID or assigned tracking number.


ORDER SYSTEM UPDATE
1. Run ORDERS_TRACKING_UPGRADE.sql in Supabase SQL Editor. It adds systematic NF-YYYY-000001 order numbers and backfills existing orders.
2. Confirm the nf-media Storage bucket is public for viewing uploaded receipt images.
3. Restore your own Supabase project URL and publishable/anon key in supabase-config.js. Never put a service-role/secret key in browser code.
4. Upload all extracted website files to the existing GitHub repository and wait for Vercel deployment.
5. Test a small online payment order. The checkout requires a screenshot for non-COD payment. Admin order cards show item lines, customer details, bill, payment reference and screenshot.
IMPORTANT: Admin access and customer tracking must be secured with Supabase Auth/RLS or server-side RPC before public production use. Do not create unrestricted public order read/update policies.


FEATURES INCLUDED IN THIS UPDATE
- Create, edit, activate/deactivate and delete promotional ad banners.
- Upload product and ad images directly from your device to Supabase Storage.
- Keep an existing product/ad image when editing other details without selecting a replacement image.
- Schedule promotional banners with optional start and end dates.
- Configure payment labels, account title, account/mobile number, IBAN, instructions and enabled methods from Admin > Online Payment Details.
- Configure product discounts and deal types from Admin > Deals & Discounts.

After replacing the website files in your GitHub repository, Vercel will deploy the update. If your database was already set up, run the two ALTER TABLE statements at the bottom of SUPABASE_SETUP.sql only if the promotional_ads starts_at/ends_at columns do not already exist.


ADMIN PASSWORD RESET (NEW)
1. Deploy the updated index.html, app.js and supabase-config.js to the same Vercel project.
2. In Supabase Dashboard > Authentication > URL Configuration, set Site URL to https://fragrances-by-nf.vercel.app.
3. Add this exact Redirect URL to the allow list: https://fragrances-by-nf.vercel.app/?reset=1
4. Open the website > Admin Panel > Forgot Password? > enter your Supabase admin email > Send Reset Link.
5. Open the email on the same browser/device. The website should show the Choose a new password screen. Enter and confirm the new password.
6. Then sign in using your admin email and new password. The old browser-local username/password login is no longer used.

IMPORTANT: The configured key is the public Publishable Key you previously supplied. If it has been rotated, replace it with the current Publishable Key from Supabase > Project Settings > API. Never use an sb_secret_ or service_role key in the browser.


PASSWORD RESET LANDING PAGE (UPDATED)
After deploying, in Supabase Dashboard > Authentication > URL Configuration, set Site URL to https://fragrances-by-nf.vercel.app and add this exact Redirect URL: https://fragrances-by-nf.vercel.app/reset-password.html . The reset email now targets this dedicated page instead of the homepage. Request a fresh reset email after deployment; old emails may still point to the previous redirect.


TEMPORARY ADMIN LOGIN
Username: admin
Password: admin
After signing in, open Change Admin Login to set your own username and a new password (8+ characters). This temporary browser-side login is not suitable as a permanent secure production credential. Anyone who knows the default can access the admin panel until you change it. For stronger security, configure Supabase Auth and database Row Level Security.
