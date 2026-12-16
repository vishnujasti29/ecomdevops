const TOKEN_KEY = "little_shop_token";
const USER_KEY = "little_shop_user";
const CART_KEY = "little_shop_cart";
const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=80";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) || 0);
}

function user() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); }
  catch { return null; }
}

function cart() {
  try {
    const items = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  updateCount();
}

function updateCount() {
  const badge = document.getElementById("cart-count");
  if (badge) badge.textContent = String(cart().reduce((sum, item) => sum + item.quantity, 0));
}

function showMessage(message, type = "error") {
  let element = document.getElementById("message");
  if (!element) {
    element = document.createElement("div");
    element.id = "message";
    element.className = "container message";
    element.setAttribute("role", "status");
    const header = document.getElementById("header");
    if (header) header.insertAdjacentElement("afterend", element);
    else document.body.prepend(element);
  }
  element.textContent = message;
  element.className = `message ${type}`;
  element.hidden = false;
}

async function api(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && typeof options.body !== "string") {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(options.body);
  }
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(`/api${url}`, { ...options, headers });
  } catch {
    throw new Error("Could not reach the shop. Check that the server is running and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function renderShell() {
  const header = document.getElementById("header");
  const footer = document.getElementById("footer");
  const currentUser = user();
  const role = currentUser && currentUser.role;
  if (header) {
    header.className = "site-header";
    header.innerHTML = `
      <div class="container nav">
        <a class="brand" href="/"><span class="brand-mark">✳</span>little shop</a>
        <nav id="nav-links" class="nav-links" aria-label="Main navigation">
          <a href="/">Shop</a>
          ${role === "admin" ? '<a href="/admin.html">Admin</a>' : ""}
        </nav>
        <div class="nav-right">
          <a href="/cart.html">Cart <span id="cart-count" class="cart-count">0</span></a>
          ${currentUser
            ? `<span class="user-name">${escapeHtml(currentUser.name.split(" ")[0])}</span><a id="logout" href="#">Log out</a>`
            : '<a href="/login.html">Sign in</a><a class="signup-link" href="/register.html">Sign up</a>'}
        </div>
        <button id="menu-toggle" class="menu-toggle" type="button" aria-label="Toggle menu" aria-expanded="false">☰</button>
      </div>`;
    document.getElementById("menu-toggle").addEventListener("click", (event) => {
      const nav = document.getElementById("nav-links");
      const open = nav.classList.toggle("open");
      event.currentTarget.setAttribute("aria-expanded", String(open));
    });
    const logout = document.getElementById("logout");
    if (logout) logout.addEventListener("click", (event) => {
      event.preventDefault();
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      window.location.href = "/";
    });
  }
  if (footer) footer.innerHTML = `
    <div class="container footer-inner">
      <a class="brand" href="/"><span class="brand-mark">✳</span>little shop</a>
      <span>Good things for everyday. © ${new Date().getFullYear()} Little Shop.</span>
    </div>`;
  updateCount();
}

function productCard(product) {
  return `<article class="product-card">
    <a class="product-image" href="/product.html?id=${encodeURIComponent(product.id)}">
      <img src="${escapeHtml(product.image || FALLBACK_IMAGE)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.src='${FALLBACK_IMAGE}'">
    </a>
    <div class="product-info">
      <p class="category">${escapeHtml(product.category)}</p>
      <h3><a href="/product.html?id=${encodeURIComponent(product.id)}">${escapeHtml(product.name)}</a></h3>
      <p class="price">${money(product.price)}</p>
    </div>
  </article>`;
}

async function loadHome() {
  const search = document.getElementById("search");
  const category = document.getElementById("category");
  const grid = document.getElementById("product-grid");
  const count = document.getElementById("result-count");
  let products = [];
  try {
    ({ products } = await api("/products"));
    const categories = [...new Set(products.map((item) => item.category))].sort();
    category.innerHTML = '<option value="">All categories</option>' +
      categories.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("");
    const draw = () => {
      const term = search.value.trim().toLowerCase();
      const selectedCategory = category.value.toLowerCase();
      const filtered = products.filter((item) => {
        const matchesText = !term || `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(term);
        return matchesText && (!selectedCategory || item.category.toLowerCase() === selectedCategory);
      });
      count.textContent = `${filtered.length} ${filtered.length === 1 ? "product" : "products"}`;
      grid.innerHTML = filtered.length
        ? filtered.map(productCard).join("")
        : '<div class="empty"><h3>No products found</h3><p>Try a different search or category.</p></div>';
    };
    search.addEventListener("input", draw);
    category.addEventListener("change", draw);
    draw();
  } catch (error) {
    showMessage(error.message);
    grid.innerHTML = '<div class="empty"><p>Products could not be loaded.</p></div>';
  }
}

async function loadProduct() {
  const container = document.getElementById("product-detail");
  const id = new URLSearchParams(location.search).get("id");
  if (!id) {
    showMessage("Product not found.");
    return;
  }
  try {
    const { product } = await api(`/products/${encodeURIComponent(id)}`);
    document.title = `${product.name} — Little Shop`;
    container.innerHTML = `
      <section class="detail">
        <img src="${escapeHtml(product.image || FALLBACK_IMAGE)}" alt="${escapeHtml(product.name)}" onerror="this.src='${FALLBACK_IMAGE}'">
        <div class="detail-copy">
          <p class="category">${escapeHtml(product.category)}</p>
          <h1>${escapeHtml(product.name)}</h1>
          <p class="price">${money(product.price)}</p>
          <p class="description">${escapeHtml(product.description)}</p>
          <p class="detail-stock">${product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}</p>
          <div class="quantity-add">
            <div class="quantity-control">
              <button id="minus" type="button" aria-label="Decrease quantity">−</button>
              <input id="quantity" type="number" min="1" max="${Math.max(1, product.stock)}" value="1" aria-label="Quantity">
              <button id="plus" type="button" aria-label="Increase quantity">+</button>
            </div>
            <button id="add-cart" class="button button-dark" type="button" ${product.stock < 1 ? "disabled" : ""}>Add to cart</button>
          </div>
        </div>
      </section>`;
    const quantity = document.getElementById("quantity");
    document.getElementById("minus").addEventListener("click", () => { quantity.value = String(Math.max(1, Number(quantity.value) - 1)); });
    document.getElementById("plus").addEventListener("click", () => { quantity.value = String(Math.min(product.stock, Number(quantity.value) + 1)); });
    document.getElementById("add-cart").addEventListener("click", () => addToCart(product, Number(quantity.value)));
  } catch (error) {
    showMessage(error.message);
  }
}

function addToCart(product, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > product.stock) {
    showMessage("Choose a valid quantity that is in stock.");
    return;
  }
  const items = cart();
  const existing = items.find((item) => item.productId === product.id);
  if (existing) {
    if (existing.quantity + quantity > product.stock) {
      showMessage("There is not enough stock for that quantity.");
      return;
    }
    existing.quantity += quantity;
  } else {
    items.push({
      productId: product.id, name: product.name, price: product.price,
      image: product.image, stock: product.stock, quantity
    });
  }
  saveCart(items);
  showMessage("Added to your cart.", "success");
}

function cartTotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

async function loadCart() {
  const container = document.getElementById("cart-content");
  const items = cart();
  if (!items.length) {
    container.innerHTML = '<div class="empty"><h2>Your cart is empty</h2><p>Find something lovely to bring home.</p><a class="button button-dark" href="/">Browse products</a></div>';
    return;
  }
  container.innerHTML = `
    <div class="cart-layout">
      <div>${items.map((item, index) => `
        <article class="cart-item" data-index="${index}">
          <a href="/product.html?id=${encodeURIComponent(item.productId)}"><img src="${escapeHtml(item.image || FALLBACK_IMAGE)}" alt="${escapeHtml(item.name)}" onerror="this.src='${FALLBACK_IMAGE}'"></a>
          <div>
            <h3><a href="/product.html?id=${encodeURIComponent(item.productId)}">${escapeHtml(item.name)}</a></h3>
            <p>${money(item.price)} each</p>
            <div class="cart-controls">
              <div class="quantity-control">
                <button type="button" data-do="minus" aria-label="Decrease quantity">−</button>
                <input type="number" min="1" max="${item.stock}" value="${item.quantity}" aria-label="Quantity">
                <button type="button" data-do="plus" aria-label="Increase quantity">+</button>
              </div>
              <button class="remove" type="button" data-do="remove">Remove</button>
            </div>
          </div>
          <span class="line-total">${money(item.price * item.quantity)}</span>
        </article>`).join("")}</div>
      <aside class="panel">
        <h2>Summary</h2>
        <div class="summary-row"><span>Subtotal</span><span>${money(cartTotal(items))}</span></div>
        <div class="summary-row total"><span>Total</span><span>${money(cartTotal(items))}</span></div>
        <a class="button button-dark" href="/checkout.html">Continue to checkout →</a>
      </aside>
    </div>`;
  container.querySelectorAll(".cart-item").forEach((row) => {
    const index = Number(row.dataset.index);
    const input = row.querySelector("input");
    const update = (quantity) => {
      const current = cart();
      if (quantity < 1) current.splice(index, 1);
      else if (quantity > current[index].stock) {
        showMessage("That quantity is not available in stock.");
        return;
      } else current[index].quantity = quantity;
      saveCart(current);
      loadCart();
    };
    row.querySelector('[data-do="minus"]').addEventListener("click", () => update(Number(input.value) - 1));
    row.querySelector('[data-do="plus"]').addEventListener("click", () => update(Number(input.value) + 1));
    row.querySelector('[data-do="remove"]').addEventListener("click", () => update(0));
    input.addEventListener("change", () => {
      const quantity = Number(input.value);
      if (!Number.isInteger(quantity)) {
        showMessage("Enter a whole-number quantity.");
        loadCart();
      } else update(quantity);
    });
  });
}

async function loadCheckout() {
  const container = document.getElementById("checkout-content");
  const items = cart();
  if (!items.length) {
    container.innerHTML = '<div class="empty"><h2>Your cart is empty</h2><p>Add something to your cart before checking out.</p><a class="button button-dark" href="/">Browse products</a></div>';
    return;
  }
  if (!localStorage.getItem(TOKEN_KEY)) {
    container.innerHTML = '<div class="empty"><h2>Sign in to place your order</h2><p>Your cart will be saved while you sign in.</p><a class="button button-dark" href="/login.html">Sign in</a></div>';
    return;
  }
  container.innerHTML = `
    <div class="checkout-layout">
      <section class="panel">
        <h2>Shipping details</h2>
        <form id="checkout-form" class="form">
          <label>Full name<input name="name" autocomplete="name" minlength="2" maxlength="100" required></label>
          <label>Address<textarea name="address" autocomplete="street-address" minlength="5" maxlength="200" required></textarea></label>
          <label>Phone<input name="phone" type="tel" autocomplete="tel" minlength="7" maxlength="30" required></label>
          <button class="button button-dark" type="submit">Place order</button>
        </form>
      </section>
      <aside class="panel">
        <h2>Your order</h2>
        ${items.map((item) => `<div class="checkout-summary-item"><span>${escapeHtml(item.name)} × ${item.quantity}</span><strong>${money(item.price * item.quantity)}</strong></div>`).join("")}
        <div class="summary-row total"><span>Total</span><span>${money(cartTotal(items))}</span></div>
      </aside>
    </div>`;
  document.getElementById("checkout-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const { order } = await api("/orders", {
        method: "POST",
        body: { ...form, items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })) }
      });
      saveCart([]);
      container.innerHTML = `<div class="empty"><h2>Thank you for your order!</h2><p>Order ${escapeHtml(order.id)} has been placed.</p><a class="button button-dark" href="/">Continue shopping</a></div>`;
    } catch (error) {
      showMessage(error.message);
      button.disabled = false;
    }
  });
}

async function handleAuth() {
  const page = document.body.dataset.page;
  const form = document.getElementById("auth-form");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const password = data.get("password");
    if (page === "register" && password !== data.get("confirmPassword")) {
      showMessage("The passwords do not match.");
      return;
    }
    const payload = { email: data.get("email"), password };
    if (page === "register") payload.name = data.get("name");
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const result = await api(page === "register" ? "/register" : "/login", { method: "POST", body: payload });
      localStorage.setItem(TOKEN_KEY, result.token);
      localStorage.setItem(USER_KEY, JSON.stringify(result.user));
      window.location.href = result.user.role === "admin" ? "/admin.html" : "/";
    } catch (error) {
      showMessage(error.message);
      button.disabled = false;
    }
  });
}

async function loadAdmin() {
  const container = document.getElementById("admin-content");
  if (!user() || user().role !== "admin" || !localStorage.getItem(TOKEN_KEY)) {
    container.innerHTML = '<div class="empty"><h2>Admin access required</h2><p>Sign in with an administrator account to manage the shop.</p><a class="button button-dark" href="/login.html">Sign in</a></div>';
    return;
  }
  container.innerHTML = `
    <section class="admin-section">
      <h2>Add a product</h2>
      <div class="panel">
        <form id="product-form" class="form">
          <label>Product name<input name="name" minlength="2" maxlength="100" required></label>
          <label>Category<input name="category" minlength="2" maxlength="50" required></label>
          <label>Description<textarea name="description" minlength="5" maxlength="1000" required></textarea></label>
          <label>Price (USD)<input name="price" type="number" min="0" max="1000000" step="0.01" required></label>
          <label>Stock<input name="stock" type="number" min="0" max="1000000" step="1" value="10" required></label>
          <label>Image URL<input name="image" type="url" maxlength="1000" placeholder="https://"></label>
          <button class="button button-dark" type="submit">Add product</button>
        </form>
      </div>
    </section>
    <section class="admin-section"><h2>Products</h2><div id="admin-products"></div></section>
    <section class="admin-section"><h2>Orders</h2><div id="admin-orders"></div></section>`;

  const productsContainer = document.getElementById("admin-products");
  const refreshProducts = async () => {
    const { products } = await api("/products");
    productsContainer.innerHTML = products.map((product) => `
      <div class="admin-product" data-id="${escapeHtml(product.id)}">
        <img src="${escapeHtml(product.image || FALLBACK_IMAGE)}" alt="" onerror="this.src='${FALLBACK_IMAGE}'">
        <div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.category)} · ${money(product.price)} · ${product.stock} in stock</p></div>
        <button class="small-button danger" type="button" data-remove>Delete</button>
      </div>`).join("") || '<p class="muted">No products found.</p>';
    productsContainer.querySelectorAll("[data-remove]").forEach((button) => {
      button.addEventListener("click", async () => {
        const row = button.closest(".admin-product");
        if (!confirm("Delete this product?")) return;
        try {
          await api(`/products/${encodeURIComponent(row.dataset.id)}`, { method: "DELETE" });
          showMessage("Product deleted.", "success");
          await refreshProducts();
        } catch (error) { showMessage(error.message); }
      });
    });
  };
  document.getElementById("product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    button.disabled = true;
    const data = new FormData(form);
    const payload = {
      name: data.get("name"), category: data.get("category"), description: data.get("description"),
      price: Number(data.get("price")), stock: Number(data.get("stock")), image: data.get("image")
    };
    try {
      await api("/products", { method: "POST", body: payload });
      form.reset();
      showMessage("Product added.", "success");
      await refreshProducts();
    } catch (error) {
      showMessage(error.message);
    } finally { button.disabled = false; }
  });
  try {
    await refreshProducts();
    const { orders } = await api("/orders");
    document.getElementById("admin-orders").innerHTML = orders.length
      ? `<div class="orders-scroll"><table class="orders-table">
          <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th></tr></thead>
          <tbody>${orders.map((order) => `<tr>
            <td>${escapeHtml(order.id)}<br><span class="muted">${new Date(order.createdAt).toLocaleDateString()}</span></td>
            <td>${escapeHtml(order.customer.name)}<br>${escapeHtml(order.customer.email)}<br>${escapeHtml(order.customer.phone)}</td>
            <td>${order.items.map((item) => `${escapeHtml(item.name)} × ${item.quantity}`).join("<br>")}</td>
            <td>${money(order.total)}</td>
          </tr>`).join("")}</tbody></table></div>`
      : '<p class="muted">No orders yet.</p>';
  } catch (error) {
    showMessage(error.message);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  renderShell();
  const loaders = {
    home: loadHome,
    product: loadProduct,
    cart: loadCart,
    checkout: loadCheckout,
    login: handleAuth,
    register: handleAuth,
    admin: loadAdmin
  };
  const loader = loaders[document.body.dataset.page];
  if (loader) await loader();
});
