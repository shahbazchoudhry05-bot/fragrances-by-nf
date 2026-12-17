(() => {
  const cfg = window.NF_SUPABASE_CONFIG || {};
  const hasSupabase =
    cfg.url &&
    cfg.anonKey &&
    !cfg.url.includes("YOUR-PROJECT-ID") &&
    window.supabase;

  const sb = hasSupabase ? window.supabase.createClient(cfg.url, cfg.anonKey) : null;

  const DEFAULT_PAYMENTS = [
    {
      id: "jazzcash",
      label: "JazzCash",
      account_title: "Fragrances by NF",
      account_number: "0300-0000000",
      iban: "",
      instructions: "Transfer the final discounted bill and enter your JazzCash Transaction ID.",
      enabled: true
    },
    {
      id: "easypaisa",
      label: "Easypaisa",
      account_title: "Fragrances by NF",
      account_number: "0345-0000000",
      iban: "",
      instructions: "Transfer the final discounted bill and enter your Easypaisa Transaction ID.",
      enabled: true
    },
    {
      id: "bank",
      label: "Bank Transfer",
      account_title: "Fragrances by NF – Signature",
      account_number: "0000-00000000",
      iban: "PK00XXXX0000000000000000",
      instructions: "Transfer the final discounted bill to the bank account / IBAN above.",
      enabled: true
    },
    {
      id: "cod",
      label: "Cash on Delivery",
      account_title: "",
      account_number: "",
      iban: "",
      instructions: "Pay the discounted bill amount in cash upon delivery.",
      enabled: true
    }
  ];

  const SEED_PRODUCTS = [
    {
      id: "p-oud-royale",
      name: "Oud Royale Extrait (100ml)",
      category: "Signature",
      price: 8500,
      discount_percent: 20,
      deal_type: "limited",
      deal_label: "Flash Weekend Offer",
      offer_starts_at: null,
      offer_ends_at: null,
      image_url: "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80",
      description: "Rich smoky agarwood layered with warm amber and spiced saffron.",
      is_active: true
    },
    {
      id: "p-velvet-duo",
      name: "Velvet Rose Duo (2 x 50ml)",
      category: "Bundle",
      price: 9000,
      discount_percent: 30,
      deal_type: "bogo",
      deal_label: "Buy 1 Get 1 Free",
      offer_starts_at: null,
      offer_ends_at: null,
      image_url: "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=80",
      description: "Damask rose and sandalwood crafted for day-to-evening wear.",
      is_active: true
    },
    {
      id: "p-discovery-3",
      name: "Signature Trio Set (3 x 30ml)",
      category: "Bundle",
      price: 12000,
      discount_percent: 10,
      deal_type: "b2g1",
      deal_label: "Buy 2 Get 1 Free",
      offer_starts_at: null,
      offer_ends_at: null,
      image_url: "https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=900&q=80",
      description: "Three best-selling signature scents in a gift-ready box.",
      is_active: true
    }
  ];

  const SEED_ADS = [
    {
      id: "ad-1",
      heading: "Signature Deals & Up to 50% Off",
      description: "Explore Buy 1 Get 1 Free, Buy 2 Get 1 Free, and limited-time bundle offers—discounts apply directly to your order bill.",
      button_text: "Shop Deals",
      image_url: "https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=1200&q=80",
      target_type: "deal",
      target_value: "all",
      is_active: true
    }
  ];

  const state = {
    products: [],
    ads: [],
    orders: [],
    cart: JSON.parse(localStorage.getItem("nf_cart") || "[]"),
    settings: {
      brand_name: "Fragrances by NF – Signature",
      currency: "PKR",
      payment_methods: DEFAULT_PAYMENTS
    },
    dealFilter: "all",
    discountFilter: "all",
    activeAdIndex: 0,
    adminUnlocked: false
  };

  const DEAL_NAMES = {
    none: "",
    bogo: "Buy 1 Get 1 Free",
    b2g1: "Buy 2 Get 1 Free",
    limited: "Limited Time Deal",
    bundle: "Bundle Offer"
  };

  function isOfferExpired(product) {
    if (!product.offer_ends_at) return false;
    return new Date(product.offer_ends_at).getTime() < Date.now();
  }

  function isOfferNotStarted(product) {
    if (!product.offer_starts_at) return false;
    return new Date(product.offer_starts_at).getTime() > Date.now();
  }

  function getEffectiveDiscount(product) {
    if (isOfferExpired(product) || isOfferNotStarted(product)) return 0;
    const d = Number(product.discount_percent || 0);
    return [10, 20, 30, 50].includes(d) ? d : 0;
  }

  function getEffectiveDealType(product) {
    if (isOfferExpired(product) || isOfferNotStarted(product)) return "none";
    return product.deal_type || "none";
  }

  function getUnitSalePrice(product) {
    const orig = Number(product.price || 0);
    const disc = getEffectiveDiscount(product);
    return Math.round((orig * (1 - disc / 100)) * 100) / 100;
  }

  // Enforced bill calculation: handles % discount AND BOGO / B2G1 free items on actual order total
  function calculateOrderBill(cartItems) {
    let subtotalOriginal = 0;
    let discountedSubtotal = 0;
    let freeItemsSavings = 0;

    const lineDetails = cartItems.map((item) => {
      const prod = state.products.find((p) => p.id === item.productId) || item.snapshot;
      const qty = Math.max(1, Number(item.qty || 1));
      const origUnit = Number(prod.price || 0);
      const discPct = getEffectiveDiscount(prod);
      const saleUnit = Math.round((origUnit * (1 - discPct / 100)) * 100) / 100;
      const dealType = getEffectiveDealType(prod);

      let freeUnits = 0;
      if (dealType === "bogo") {
        // Every 2nd unit is free (1 free per pair)
        freeUnits = Math.floor(qty / 2);
      } else if (dealType === "b2g1") {
        // Every 3rd unit is free (1 free per group of 3)
        freeUnits = Math.floor(qty / 3);
      }

      const paidUnits = Math.max(0, qty - freeUnits);
      const itemOrigTotal = origUnit * qty;
      const itemSaleBeforeFree = saleUnit * qty;
      const itemFreeValue = freeUnits * saleUnit;
      const itemFinalTotal = Math.max(0, Math.round((saleUnit * paidUnits) * 100) / 100);

      subtotalOriginal += itemOrigTotal;
      discountedSubtotal += itemFinalTotal;
      freeItemsSavings += itemFreeValue;

      return {
        ...item,
        name: prod.name,
        qty,
        freeUnits,
        origUnit,
        saleUnit,
        discPct,
        dealType,
        itemFinalTotal
      };
    });

    subtotalOriginal = Math.round(subtotalOriginal * 100) / 100;
    discountedSubtotal = Math.round(discountedSubtotal * 100) / 100;
    freeItemsSavings = Math.round(freeItemsSavings * 100) / 100;
    const totalDiscountAmount = Math.max(0, Math.round((subtotalOriginal - discountedSubtotal) * 100) / 100);

    return {
      lineDetails,
      subtotalOriginal,
      freeItemsSavings,
      discountAmount: totalDiscountAmount,
      finalTotal: discountedSubtotal
    };
  }

  function fmtMoney(amount) {
    const cur = state.settings.currency || "PKR";
    return `${cur} ${Number(amount || 0).toLocaleString()}`;
  }

  function saveCartLocal() {
    localStorage.setItem("nf_cart", JSON.stringify(state.cart));
    updateCartBadge();
  }

  function updateCartBadge() {
    const totalQty = state.cart.reduce((sum, i) => sum + Number(i.qty || 1), 0);
    document.getElementById("cartCount").textContent = totalQty;
  }

  // Upload file to Supabase Storage bucket, with local preview fallback if unconfigured
  async function uploadToSupabaseStorage(file, folder) {
    if (!file) return null;
    if (!sb) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
    }
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${folder}/${Date.now()}_${cleanName}`;
    const { error } = await sb.storage.from(cfg.bucket || "nf-media").upload(path, file, {
      upsert: false
    });
    if (error) throw error;
    const { data } = sb.storage.from(cfg.bucket || "nf-media").getPublicUrl(path);
    return data.publicUrl;
  }


  async function loadOrders() {
    if (sb) {
      const { data, error } = await sb.from("orders").select("*").order("created_at", { ascending: false });
      if (error) {
        document.getElementById("adminOrdersList").textContent =
          "Could not load orders. Run the supplied ORDERS_TRACKING_UPGRADE.sql in Supabase SQL Editor. " + error.message;
        return;
      }
      state.orders = data || [];
    } else {
      state.orders = JSON.parse(localStorage.getItem("nf_orders") || "[]");
    }
    renderOrdersDashboard();
  }

  function renderOrdersDashboard() {
    const orders = state.orders || [];
    const active = orders.filter(o => String(o.status || "pending").toLowerCase() !== "cancelled");
    const revenue = active.reduce((sum,o) => sum + Number(o.final_total || 0),0);
    document.getElementById("totalOrdersStat").textContent = orders.length;
    document.getElementById("newOrdersStat").textContent = orders.filter(o => ["pending","new"].includes(String(o.status||"pending").toLowerCase())).length;
    document.getElementById("totalSalesStat").textContent = fmtMoney(revenue);
    const host = document.getElementById("adminOrdersList");
    if (!orders.length) { host.innerHTML = '<p class="muted">No orders received yet. New orders will appear here.</p>'; return; }
    host.innerHTML = orders.map(o => {
      const oid = String(o.id || "");
      const orderNo = String(o.order_number || (`NF-${oid.slice(0,8).toUpperCase()}`));
      const items = Array.isArray(o.items) ? o.items.map(i => `<li>${escapeHtml(i.name || "Item")} × ${Number(i.qty||1)}${Number(i.freeUnits||0) ? ` (${Number(i.freeUnits)} free)` : ""} — ${fmtMoney(i.itemFinalTotal || 0)}</li>`).join("") : '<li>Item details unavailable</li>';
      const status = String(o.status || "pending").toLowerCase();
      const proof = o.payment_screenshot_url ? `<a class="payment-proof-link" href="${escapeHtml(o.payment_screenshot_url)}" target="_blank" rel="noopener"><img class="payment-proof-thumb" src="${escapeHtml(o.payment_screenshot_url)}" alt="Payment proof for ${escapeHtml(orderNo)}" />Open full payment screenshot</a>` : '<p class="muted">No payment screenshot uploaded.</p>';
      return `<article class="admin-order-card" data-order-id="${escapeHtml(oid)}">
        <div class="admin-order-top"><div><strong>${escapeHtml(orderNo)}</strong><small>Placed: ${new Date(o.created_at || Date.now()).toLocaleString()}</small></div><b>${fmtMoney(o.final_total)}</b></div>
        <div class="order-detail-grid"><p><strong>Customer:</strong> ${escapeHtml(o.customer_name||"Not provided")}</p><p><strong>Phone:</strong> ${escapeHtml(o.customer_phone||"Not provided")}</p><p class="span-2"><strong>Delivery address:</strong> ${escapeHtml(o.customer_address||"Not provided")}</p><p><strong>Payment:</strong> ${escapeHtml(o.payment_method||"Not provided")}</p><p><strong>Transaction reference:</strong> ${escapeHtml(o.payment_reference||"—")}</p><p><strong>Subtotal:</strong> ${fmtMoney(o.subtotal_original||0)}</p><p><strong>Discount:</strong> ${fmtMoney(o.discount_amount||0)}</p></div>
        <p><strong>Products ordered:</strong></p><ul class="order-items-list">${items}</ul>
        <div class="payment-proof-panel"><strong>Payment screenshot / receipt</strong>${proof}</div>
        <div class="order-admin-controls">
          <label>Status<select class="order-status-select">${["pending","confirmed","processing","shipped","delivered","cancelled"].map(x=>`<option value="${x}" ${status===x?"selected":""}>${x[0].toUpperCase()+x.slice(1)}</option>`).join("")}</select></label>
          <label>Tracking number<input class="order-tracking-input" value="${escapeHtml(o.tracking_number||"")}" placeholder="e.g. NF-2026-0001" /></label>
          <button type="button" class="btn btn-gold save-order-btn">Save Update</button>
        </div>
      </article>`;
    }).join("");
    host.querySelectorAll(".save-order-btn").forEach(btn => btn.addEventListener("click", async () => {
      const card = btn.closest(".admin-order-card"); const id = card.dataset.orderId;
      const patch = { status: card.querySelector(".order-status-select").value, tracking_number: card.querySelector(".order-tracking-input").value.trim() };
      if (sb) { const { error } = await sb.from("orders").update(patch).eq("id", id); if (error) { alert("Could not update order: " + error.message); return; } }
      else { state.orders = state.orders.map(o => String(o.id)===id ? {...o,...patch}:o); localStorage.setItem("nf_orders",JSON.stringify(state.orders)); }
      await loadOrders(); alert("Order updated.");
    }));
  }

  document.getElementById("refreshOrdersBtn").addEventListener("click", loadOrders);
  document.getElementById("trackOrderForm").addEventListener("submit", async e => {
    e.preventDefault();
    const term = document.getElementById("trackOrderInput").value.trim();
    const box = document.getElementById("trackOrderResult");
    box.textContent = "Searching…";
    let found = null;
    if (sb) {
      let q = await sb.from("orders").select("id,order_number,status,tracking_number,created_at,final_total").eq("order_number",term).maybeSingle();
      if (!q.data) q = await sb.from("orders").select("id,order_number,status,tracking_number,created_at,final_total").eq("tracking_number",term).maybeSingle();
      if (!q.data && /^[0-9a-f-]{20,}$/i.test(term)) q = await sb.from("orders").select("id,order_number,status,tracking_number,created_at,final_total").eq("id",term).maybeSingle();
      if (q.error) { box.textContent = "Tracking is temporarily unavailable. Please contact the store with your order number."; return; }
      found = q.data;
    } else {
      const list = JSON.parse(localStorage.getItem("nf_orders") || "[]");
      found = list.find(o => String(o.order_number||"").toLowerCase()===term.toLowerCase() || String(o.tracking_number||"").toLowerCase()===term.toLowerCase() || String(o.id)===term);
    }
    if (!found) { box.textContent = "Order not found. Please check your order number or tracking number."; return; }
    const displayNo = found.order_number || `NF-${String(found.id).slice(0,8).toUpperCase()}`;
    box.innerHTML = `<div class="track-card"><span>${escapeHtml(displayNo)}</span><strong>${escapeHtml(String(found.status||"pending").toUpperCase())}</strong><p>Courier tracking number: ${escapeHtml(found.tracking_number||"Not assigned yet")}</p><p>Order date: ${new Date(found.created_at||Date.now()).toLocaleString()}</p><p>Total: ${fmtMoney(found.final_total)}</p></div>`;
  });

  async function loadAllData() {
    if (sb) {
      const [prodsRes, adsRes, setRes] = await Promise.all([
        sb.from("products").select("*").order("created_at", { ascending: false }),
        sb.from("promotional_ads").select("*").order("sort_order", { ascending: true }),
        sb.from("store_settings").select("*").eq("id", "default").maybeSingle()
      ]);
      state.products = prodsRes.data && prodsRes.data.length ? prodsRes.data : SEED_PRODUCTS;
      state.ads = adsRes.data && adsRes.data.length ? adsRes.data : SEED_ADS;
      if (setRes.data) {
        state.settings = {
          brand_name: setRes.data.brand_name || "Fragrances by NF – Signature",
          currency: setRes.data.currency || "PKR",
          payment_methods: Array.isArray(setRes.data.payment_methods) && setRes.data.payment_methods.length
            ? setRes.data.payment_methods
            : DEFAULT_PAYMENTS
        };
      }
    } else {
      state.products = JSON.parse(localStorage.getItem("nf_products") || "null") || SEED_PRODUCTS;
      state.ads = JSON.parse(localStorage.getItem("nf_ads") || "null") || SEED_ADS;
      const savedSet = JSON.parse(localStorage.getItem("nf_settings") || "null");
      if (savedSet) state.settings = savedSet;
    }

    document.getElementById("brandTitle").textContent = state.settings.brand_name;
    document.title = state.settings.brand_name;
    renderAll();
  }

  function persistLocalFallback() {
    if (!sb) {
      localStorage.setItem("nf_products", JSON.stringify(state.products));
      localStorage.setItem("nf_ads", JSON.stringify(state.ads));
      localStorage.setItem("nf_settings", JSON.stringify(state.settings));
    }
  }

  function renderPromoAds() {
    const activeAds = state.ads.filter((a) => a.is_active !== false);
    const stage = document.getElementById("promoBannerStage");
    const dots = document.getElementById("promoDots");

    if (!activeAds.length) {
      stage.innerHTML = `<div class="card-box"><p>No active promotional ads right now.</p></div>`;
      dots.innerHTML = "";
      return;
    }

    if (state.activeAdIndex >= activeAds.length) state.activeAdIndex = 0;
    const ad = activeAds[state.activeAdIndex];

    stage.innerHTML = `
      <div class="promo-banner" data-ad-id="${ad.id}">
        <img src="${ad.image_url}" alt="${escapeHtml(ad.heading)}" />
        <div class="promo-content">
          <h3>${escapeHtml(ad.heading)}</h3>
          <p>${escapeHtml(ad.description || "")}</p>
          <div><button type="button" class="btn btn-gold">${escapeHtml(ad.button_text || "Shop Now")}</button></div>
        </div>
      </div>
    `;

    stage.querySelector(".promo-banner").addEventListener("click", () => handleAdClick(ad));

    dots.innerHTML = activeAds
      .map((_, idx) => `<button type="button" class="dot-btn ${idx === state.activeAdIndex ? "active" : ""}" data-dot="${idx}"></button>`)
      .join("");

    dots.querySelectorAll("[data-dot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeAdIndex = Number(btn.dataset.dot);
        renderPromoAds();
      });
    });
  }

  function handleAdClick(ad) {
    if (ad.target_type === "deal") {
      state.dealFilter = ad.target_value || "all";
      document.querySelectorAll("#dealFilters .pill").forEach((p) =>
        p.classList.toggle("active", p.dataset.deal === state.dealFilter)
      );
      renderDeals();
      document.getElementById("deals-section").scrollIntoView({ behavior: "smooth" });
    } else if (ad.target_type === "product" && ad.target_value) {
      const targetProd = state.products.find((p) => p.id === ad.target_value);
      if (targetProd) {
        addToCart(targetProd.id);
        openModal("cartModal");
        return;
      }
      document.getElementById("catalog-section").scrollIntoView({ behavior: "smooth" });
    } else {
      document.getElementById("catalog-section").scrollIntoView({ behavior: "smooth" });
    }
  }

  function renderProductCard(p) {
    const expired = isOfferExpired(p);
    const disc = getEffectiveDiscount(p);
    const dealType = getEffectiveDealType(p);
    const salePrice = getUnitSalePrice(p);
    const dealText = p.deal_label || DEAL_NAMES[dealType] || "";

    return `
      <article class="card">
        <div class="card-media">
          <img src="${p.image_url || "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=800&q=80"}" alt="${escapeHtml(p.name)}" />
          <div class="badge-row">
            ${disc > 0 ? `<span class="badge badge-disc">${disc}% OFF</span>` : ""}
            ${dealText ? `<span class="badge badge-deal">${escapeHtml(dealText)}</span>` : ""}
            ${expired ? `<span class="badge badge-expired">Offer Ended</span>` : ""}
          </div>
        </div>
        <div class="card-body">
          <div class="card-title">${escapeHtml(p.name)}</div>
          <p class="card-desc">${escapeHtml(p.description || "")}</p>
          <div class="price-line">
            <span class="sale-price">${fmtMoney(salePrice)}</span>
            ${disc > 0 ? `<span class="orig-price">${fmtMoney(p.price)}</span>` : ""}
          </div>
          ${p.offer_ends_at && !expired ? `<div class="deal-note">Ends: ${new Date(p.offer_ends_at).toLocaleString()}</div>` : ""}
          <button type="button" class="btn btn-gold" data-add="${p.id}">Add to Bag</button>
        </div>
      </article>
    `;
  }

  function renderDeals() {
    const activeProducts = state.products.filter((p) => p.is_active !== false);
    const dealProducts = activeProducts.filter((p) => {
      const dt = getEffectiveDealType(p);
      const disc = getEffectiveDiscount(p);
      const hasAnyDeal = dt !== "none" || disc > 0;
      if (!hasAnyDeal) return false;
      if (state.dealFilter === "all") return true;
      return dt === state.dealFilter;
    });

    const grid = document.getElementById("dealsGrid");
    grid.innerHTML = dealProducts.length
      ? dealProducts.map(renderProductCard).join("")
      : `<p class="card-desc">No active deals in this filter right now.</p>`;
    bindAddButtons(grid);
  }

  function renderProducts() {
    const activeProducts = state.products.filter((p) => {
      if (p.is_active === false) return false;
      if (state.discountFilter === "all") return true;
      return getEffectiveDiscount(p) === Number(state.discountFilter);
    });

    const grid = document.getElementById("productsGrid");
    grid.innerHTML = activeProducts.length
      ? activeProducts.map(renderProductCard).join("")
      : `<p class="card-desc">No fragrances match this discount filter.</p>`;
    bindAddButtons(grid);
  }

  function bindAddButtons(container) {
    container.querySelectorAll("[data-add]").forEach((btn) => {
      btn.addEventListener("click", () => addToCart(btn.dataset.add));
    });
  }

  function addToCart(productId) {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    const existing = state.cart.find((i) => i.productId === productId);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        productId,
        qty: 1,
        snapshot: { ...prod }
      });
    }
    saveCartLocal();
    renderCart();
  }

  function renderCart() {
    const listEl = document.getElementById("cartItemsList");
    const billEl = document.getElementById("billSummary");

    if (!state.cart.length) {
      listEl.innerHTML = `<p class="card-desc">Your bag is empty.</p>`;
      billEl.innerHTML = "";
      return;
    }

    const bill = calculateOrderBill(state.cart);
    listEl.innerHTML = bill.lineDetails
      .map(
        (line) => `
        <div class="admin-row">
          <div>
            <strong>${escapeHtml(line.name)}</strong>
            <div class="card-desc">
              Unit: ${fmtMoney(line.saleUnit)} ${line.discPct > 0 ? `(was ${fmtMoney(line.origUnit)}, ${line.discPct}% off)` : ""}
              ${line.freeUnits > 0 ? `• <strong>${line.freeUnits} Free Item(s) applied</strong>` : ""}
            </div>
          </div>
          <div class="inline-row">
            <button type="button" class="btn btn-sm" data-qty="${line.productId}" data-delta="-1">-</button>
            <span>${line.qty}</span>
            <button type="button" class="btn btn-sm" data-qty="${line.productId}" data-delta="1">+</button>
            <strong>${fmtMoney(line.itemFinalTotal)}</strong>
          </div>
        </div>
      `
      )
      .join("");

    listEl.querySelectorAll("[data-qty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.dataset.qty;
        const delta = Number(btn.dataset.delta);
        const item = state.cart.find((i) => i.productId === pid);
        if (!item) return;
        item.qty += delta;
        if (item.qty <= 0) state.cart = state.cart.filter((i) => i.productId !== pid);
        saveCartLocal();
        renderCart();
      });
    });

    billEl.innerHTML = `
      <div class="bill-row"><span>Original Subtotal</span><span>${fmtMoney(bill.subtotalOriginal)}</span></div>
      <div class="bill-row"><span>Total Discount & Free-Item Savings</span><span>- ${fmtMoney(bill.discountAmount)}</span></div>
      <div class="bill-row bill-total"><span>Final Order Bill</span><span>${fmtMoney(bill.finalTotal)}</span></div>
    `;

    renderPaymentMethodDropdown();
  }

  function renderPaymentMethodDropdown() {
    const sel = document.getElementById("paymentMethodSelect");
    const enabledMethods = (state.settings.payment_methods || []).filter((m) => m.enabled !== false);
    sel.innerHTML = enabledMethods
      .map((m) => `<option value="${m.id}">${escapeHtml(m.label)}</option>`)
      .join("");
    updatePaymentInstructions();
  }

  function updatePaymentInstructions() {
    const selId = document.getElementById("paymentMethodSelect").value;
    const method = (state.settings.payment_methods || []).find((m) => m.id === selId);
    const box = document.getElementById("paymentInstructionsBox");
    if (!method) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = `
      <strong>${escapeHtml(method.label)} Details</strong><br/>
      ${method.account_title ? `Title: <strong>${escapeHtml(method.account_title)}</strong><br/>` : ""}
      ${method.account_number ? `Account / Number: <strong>${escapeHtml(method.account_number)}</strong><br/>` : ""}
      ${method.iban ? `IBAN: <strong>${escapeHtml(method.iban)}</strong><br/>` : ""}
      <span>${escapeHtml(method.instructions || "")}</span>
    `;
  }

  // Admin rendering & actions
  function renderAdminAll() {
    renderAdminProducts();
    renderAdminAds();
    renderPaymentEditor();
  }

  function renderAdminProducts() {
    const el = document.getElementById("adminProductsList");
    el.innerHTML = state.products
      .map((p) => {
        const expired = isOfferExpired(p);
        return `
          <div class="admin-row">
            <div>
              <strong>${escapeHtml(p.name)}</strong> — ${fmtMoney(p.price)}
              <span class="badge badge-disc">${getEffectiveDiscount(p)}% OFF</span>
              <span class="badge badge-deal">${escapeHtml(DEAL_NAMES[p.deal_type] || "Standard")}</span>
              ${expired ? `<span class="badge badge-expired">Expired</span>` : ""}
            </div>
            <div class="inline-row">
              <button type="button" class="btn btn-sm btn-outline" data-edit-prod="${p.id}">Edit</button>
              <button type="button" class="btn btn-sm" data-expire-prod="${p.id}">Expire Offer</button>
              <button type="button" class="btn btn-sm btn-danger" data-del-prod="${p.id}">Delete</button>
            </div>
          </div>
        `;
      })
      .join("");

    el.querySelectorAll("[data-edit-prod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = state.products.find((x) => x.id === btn.dataset.editProd);
        if (!p) return;
        document.getElementById("editProductId").value = p.id;
        document.getElementById("prodName").value = p.name;
        document.getElementById("prodCategory").value = p.category || "Signature";
        document.getElementById("prodPrice").value = p.price;
        document.getElementById("prodDiscount").value = String(p.discount_percent || 0);
        document.getElementById("prodDealType").value = p.deal_type || "none";
        document.getElementById("prodDealLabel").value = p.deal_label || "";
        document.getElementById("prodStart").value = toLocalInput(p.offer_starts_at);
        document.getElementById("prodEnd").value = toLocalInput(p.offer_ends_at);
        document.getElementById("prodImageUrl").value = p.image_url || "";
        document.getElementById("prodDesc").value = p.description || "";
        document.getElementById("dealFormTitle").textContent = "Editing Product / Deal";
      });
    });

    el.querySelectorAll("[data-expire-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const p = state.products.find((x) => x.id === btn.dataset.expireProd);
        if (!p) return;
        const patch = {
          discount_percent: 0,
          deal_type: "none",
          deal_label: "",
          offer_ends_at: new Date().toISOString()
        };
        if (sb) await sb.from("products").update(patch).eq("id", p.id);
        Object.assign(p, patch);
        persistLocalFallback();
        renderAll();
      });
    });

    el.querySelectorAll("[data-del-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.delProd;
        if (sb) await sb.from("products").delete().eq("id", id);
        state.products = state.products.filter((x) => x.id !== id);
        persistLocalFallback();
        renderAll();
      });
    });
  }

  function renderAdminAds() {
    const el = document.getElementById("adminAdsList");
    el.innerHTML = state.ads
      .map(
        (ad) => `
        <div class="admin-row">
          <div>
            <strong>${escapeHtml(ad.heading)}</strong>
            <span class="badge ${ad.is_active !== false ? "badge-deal" : "badge-expired"}">
              ${ad.is_active !== false ? "Active" : "Inactive"}
            </span>
          </div>
          <div class="inline-row">
            <button type="button" class="btn btn-sm btn-outline" data-toggle-ad="${ad.id}">
              ${ad.is_active !== false ? "Deactivate" : "Activate"}
            </button>
            <button type="button" class="btn btn-sm btn-danger" data-del-ad="${ad.id}">Delete</button>
          </div>
        </div>
      `
      )
      .join("");

    el.querySelectorAll("[data-toggle-ad]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const ad = state.ads.find((x) => x.id === btn.dataset.toggleAd);
        if (!ad) return;
        ad.is_active = ad.is_active === false ? true : false;
        if (sb) await sb.from("promotional_ads").update({ is_active: ad.is_active }).eq("id", ad.id);
        persistLocalFallback();
        renderAll();
      });
    });

    el.querySelectorAll("[data-del-ad]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.delAd;
        if (sb) await sb.from("promotional_ads").delete().eq("id", id);
        state.ads = state.ads.filter((x) => x.id !== id);
        persistLocalFallback();
        renderAll();
      });
    });
  }

  function renderPaymentEditor() {
    document.getElementById("storeBrandInput").value = state.settings.brand_name || "";
    document.getElementById("storeCurrencyInput").value = state.settings.currency || "PKR";

    const editor = document.getElementById("paymentMethodsEditor");
    editor.innerHTML = state.settings.payment_methods
      .map(
        (m, idx) => `
        <div class="card-box" data-pm-idx="${idx}">
          <label class="checkbox-inline">
            <input type="checkbox" class="pm-enabled" ${m.enabled !== false ? "checked" : ""} />
            <strong>${escapeHtml(m.label)}</strong>
          </label>
          <input type="text" class="pm-label" value="${escapeAttr(m.label)}" placeholder="Method Label" />
          <input type="text" class="pm-title" value="${escapeAttr(m.account_title || "")}" placeholder="Account Title" />
          <input type="text" class="pm-number" value="${escapeAttr(m.account_number || "")}" placeholder="Account / Mobile Number" />
          <input type="text" class="pm-iban" value="${escapeAttr(m.iban || "")}" placeholder="IBAN (optional)" />
          <input type="text" class="pm-inst" value="${escapeAttr(m.instructions || "")}" placeholder="Payment Instructions" />
        </div>
      `
      )
      .join("");
  }

  function toLocalInput(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function toIsoOrNull(val) {
    return val ? new Date(val).toISOString() : null;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, "&#39;");
  }

  function openModal(id) {
    const el = document.getElementById(id);
    el.classList.remove("hidden");
    el.setAttribute("aria-hidden", "false");
    if (id === "cartModal") renderCart();
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    el.classList.add("hidden");
    el.setAttribute("aria-hidden", "true");
  }

  function renderAll() {
    renderPromoAds();
    renderDeals();
    renderProducts();
    updateCartBadge();
    if (state.adminUnlocked) renderAdminAll();
  }

  // Event listeners
  document.getElementById("openCartBtn").addEventListener("click", () => openModal("cartModal"));
  document.getElementById("openAdminBtn").addEventListener("click", () => openModal("adminModal"));
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll("#dealFilters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll("#dealFilters .pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      state.dealFilter = pill.dataset.deal;
      renderDeals();
    });
  });

  document.querySelectorAll("#discountFilters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll("#discountFilters .pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      state.discountFilter = pill.dataset.disc;
      renderProducts();
    });
  });

  document.getElementById("paymentMethodSelect").addEventListener("change", updatePaymentInstructions);

  document.getElementById("checkoutForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.cart.length) return;
    const bill = calculateOrderBill(state.cart);
    const proofFile = document.getElementById("paymentProofFile").files[0];
    const selectedPayment = document.getElementById("paymentMethodSelect").value;
    if (selectedPayment !== "cod" && !proofFile) {
      document.getElementById("orderStatusMsg").textContent = "Please upload your payment screenshot for online payment.";
      return;
    }
    let proofUrl = "";
    try {
      if (proofFile) proofUrl = await uploadToSupabaseStorage(proofFile, "payment-proofs") || "";
    } catch (uploadError) {
      document.getElementById("orderStatusMsg").textContent = "Payment screenshot upload failed: " + uploadError.message;
      return;
    }
    const payload = {
      customer_name: document.getElementById("custName").value.trim(),
      customer_phone: document.getElementById("custPhone").value.trim(),
      customer_address: document.getElementById("custAddress").value.trim(),
      payment_method: document.getElementById("paymentMethodSelect").value,
      payment_reference: document.getElementById("paymentRef").value.trim(),
      payment_screenshot_url: proofUrl,
      tracking_number: "",
      items: bill.lineDetails,
      subtotal_original: bill.subtotalOriginal,
      discount_amount: bill.discountAmount,
      final_total: bill.finalTotal,
      status: "pending"
    };

    if (sb) {
      const { data: insertedOrder, error } = await sb.from("orders").insert(payload).select().single();
      if (error) {
        document.getElementById("orderStatusMsg").textContent = `Order error: ${error.message}`;
        return;
      }
      state.orders.unshift(insertedOrder);
    } else {
      const localOrder = { ...payload, id: `NF-${Date.now()}`, order_number: `NF-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`, created_at: new Date().toISOString() };
      state.orders.unshift(localOrder);
      localStorage.setItem("nf_orders", JSON.stringify(state.orders));
    }

    state.cart = [];
    saveCartLocal();
    renderCart();
    e.target.reset();
    document.getElementById("orderStatusMsg").textContent =
      `Order confirmed! Your order ID is ${state.orders[0]?.id}. Final Bill: ${fmtMoney(payload.finalTotal)}. Save this ID to track your order.`;
  });

  // Admin tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });

  // Save Product / Deal
  document.getElementById("dealProductForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const file = document.getElementById("prodImageFile").files[0];
    let imgUrl = document.getElementById("prodImageUrl").value.trim();
    if (file) imgUrl = await uploadToSupabaseStorage(file, "products");

    const editId = document.getElementById("editProductId").value;
    const record = {
      name: document.getElementById("prodName").value.trim(),
      category: document.getElementById("prodCategory").value.trim() || "Signature",
      price: Number(document.getElementById("prodPrice").value || 0),
      discount_percent: Number(document.getElementById("prodDiscount").value || 0),
      deal_type: document.getElementById("prodDealType").value,
      deal_label: document.getElementById("prodDealLabel").value.trim(),
      offer_starts_at: toIsoOrNull(document.getElementById("prodStart").value),
      offer_ends_at: toIsoOrNull(document.getElementById("prodEnd").value),
      image_url: imgUrl,
      description: document.getElementById("prodDesc").value.trim(),
      is_active: true
    };

    if (sb) {
      if (editId) {
        const { data } = await sb.from("products").update(record).eq("id", editId).select().single();
        state.products = state.products.map((p) => (p.id === editId ? data : p));
      } else {
        const { data } = await sb.from("products").insert(record).select().single();
        if (data) state.products.unshift(data);
      }
    } else if (editId) {
      state.products = state.products.map((p) => (p.id === editId ? { ...p, ...record } : p));
    } else {
      state.products.unshift({ id: `p-${Date.now()}`, ...record });
    }

    persistLocalFallback();
    document.getElementById("resetDealFormBtn").click();
    renderAll();
  });

  document.getElementById("resetDealFormBtn").addEventListener("click", () => {
    document.getElementById("dealProductForm").reset();
    document.getElementById("editProductId").value = "";
    document.getElementById("dealFormTitle").textContent = "Create / Edit Product Deal & Discount";
  });

  // Save Promotional Ad
  document.getElementById("promoAdForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const file = document.getElementById("adImageFile").files[0];
    let imgUrl = document.getElementById("adImageUrl").value.trim();
    if (file) imgUrl = await uploadToSupabaseStorage(file, "ads");
    if (!imgUrl) imgUrl = "https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=1200&q=80";

    const adRecord = {
      heading: document.getElementById("adHeading").value.trim(),
      description: document.getElementById("adDesc").value.trim(),
      button_text: document.getElementById("adButtonText").value.trim() || "Explore Offer",
      image_url: imgUrl,
      target_type: document.getElementById("adTargetType").value,
      target_value: document.getElementById("adTargetValue").value.trim(),
      is_active: document.getElementById("adActive").checked
    };

    if (sb) {
      const { data } = await sb.from("promotional_ads").insert(adRecord).select().single();
      if (data) state.ads.push(data);
    } else {
      state.ads.push({ id: `ad-${Date.now()}`, ...adRecord });
    }

    persistLocalFallback();
    e.target.reset();
    renderAll();
  });

  // Save Editable Online Payment Details
  document.getElementById("paymentSettingsForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const brandName = document.getElementById("storeBrandInput").value.trim() || "Fragrances by NF – Signature";
    const currency = document.getElementById("storeCurrencyInput").value.trim() || "PKR";

    const updatedMethods = Array.from(document.querySelectorAll("#paymentMethodsEditor [data-pm-idx]")).map((box, idx) => {
      const base = state.settings.payment_methods[idx] || {};
      return {
        ...base,
        enabled: box.querySelector(".pm-enabled").checked,
        label: box.querySelector(".pm-label").value.trim() || base.label,
        account_title: box.querySelector(".pm-title").value.trim(),
        account_number: box.querySelector(".pm-number").value.trim(),
        iban: box.querySelector(".pm-iban").value.trim(),
        instructions: box.querySelector(".pm-inst").value.trim()
      };
    });

    state.settings = { brand_name: brandName, currency, payment_methods: updatedMethods };

    if (sb) {
      await sb.from("store_settings").upsert({
        id: "default",
        brand_name: brandName,
        currency,
        payment_methods: updatedMethods,
        updated_at: new Date().toISOString()
      });
    }
    persistLocalFallback();
    document.getElementById("brandTitle").textContent = brandName;
    renderPaymentMethodDropdown();
    alert("Online payment details saved.");
  });

  loadAllData();
const CREDS_STORAGE_KEY = "nf_admin_credentials";

  function getAdminCredentials() {
    try {
      const saved = JSON.parse(localStorage.getItem(CREDS_STORAGE_KEY) || "null");
      if (saved && saved.username && saved.password) {
        return { username: String(saved.username), password: String(saved.password) };
      }
    } catch (_) {
      // ignore storage parse errors
    }
    return {
      username: String(cfg.adminUsername || "admin"),
      password: String(cfg.adminPin || "NF2026")
    };
  }

  function saveAdminCredentials(username, password) {
    localStorage.setItem(
      CREDS_STORAGE_KEY,
      JSON.stringify({ username: username.trim(), password: password })
    );
  }

  document.getElementById("adminUnlockBtn").addEventListener("click", () => {
    const enteredUser = document.getElementById("adminUserInput").value.trim();
    const enteredPass = document.getElementById("adminPinInput").value;
    const msgEl = document.getElementById("adminLoginMsg");
    const creds = getAdminCredentials();

    if (enteredUser === creds.username && enteredPass === creds.password) {
      state.adminUnlocked = true;
      msgEl.textContent = "";
      document.getElementById("adminGate").classList.add("hidden");
      document.getElementById("adminWorkspace").classList.remove("hidden");
      renderAdminAll();
      loadOrders();
    } else {
      msgEl.textContent = "Invalid username or password.";
    }
  });

  document.getElementById("toggleChangeCredsBtn").addEventListener("click", () => {
    const form = document.getElementById("changeCredsForm");
    const creds = getAdminCredentials();
    document.getElementById("newAdminUsername").value = creds.username;
    document.getElementById("newAdminPassword").value = "";
    document.getElementById("confirmAdminPassword").value = "";
    document.getElementById("credsStatusMsg").textContent = "";
    form.classList.toggle("hidden");
  });

  document.getElementById("cancelCredsBtn").addEventListener("click", () => {
    document.getElementById("changeCredsForm").classList.add("hidden");
    document.getElementById("credsStatusMsg").textContent = "";
  });

  document.getElementById("changeCredsForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const newUser = document.getElementById("newAdminUsername").value.trim();
    const newPass = document.getElementById("newAdminPassword").value;
    const confirmPass = document.getElementById("confirmAdminPassword").value;
    const msgEl = document.getElementById("credsStatusMsg");

    if (!newUser) {
      msgEl.style.color = "#ff9485";
      msgEl.textContent = "Username cannot be empty.";
      return;
    }
    if (newPass.length < 4) {
      msgEl.style.color = "#ff9485";
      msgEl.textContent = "Password must be at least 4 characters.";
      return;
    }
    if (newPass !== confirmPass) {
      msgEl.style.color = "#ff9485";
      msgEl.textContent = "Passwords do not match.";
      return;
    }

    saveAdminCredentials(newUser, newPass);
    msgEl.style.color = "var(--ok)";
    msgEl.textContent = "Username and password updated.";
    document.getElementById("newAdminPassword").value = "";
    document.getElementById("confirmAdminPassword").value = "";
  });
})();