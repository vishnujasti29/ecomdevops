require("dotenv").config();

const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { files, readCollection, writeCollection } = require("./store");
const { JWT_SECRET, requireAuth, requireAdmin } = require("./auth");
require("./seed");

const app = express();
const port = Number(process.env.PORT) || 3000;
const publicDirectory = path.join(__dirname, "public");
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.disable("x-powered-by");
app.use(express.json({ limit: "50kb" }));
app.use((req, res, next) => {
  if (req.body === undefined) req.body = {};
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({ error: "Request body must be a JSON object." });
  }
  return next();
});

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validateProduct(input) {
  const name = cleanText(input.name, 100);
  const category = cleanText(input.category, 50);
  const description = cleanText(input.description, 1000);
  const image = cleanText(input.image, 1000);
  const price = input.price;
  const stock = input.stock === undefined || input.stock === "" ? 0 : Number(input.stock);

  if (name.length < 2) throw new Error("Product name must be at least 2 characters.");
  if (category.length < 2) throw new Error("Category must be at least 2 characters.");
  if (description.length < 5) throw new Error("Description must be at least 5 characters.");
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 1000000) {
    throw new Error("Enter a valid product price.");
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) {
    throw new Error("Stock must be a non-negative whole number.");
  }
  if (image && !/^https?:\/\//i.test(image)) throw new Error("Image must be an http or https URL.");
  return { name, category, description, price, stock, image };
}

function validateAddress(input) {
  const name = cleanText(input.name, 100);
  const address = cleanText(input.address, 200);
  const phone = cleanText(input.phone, 30);
  if (name.length < 2) throw new Error("Enter your full name.");
  if (address.length < 5) throw new Error("Enter a valid shipping address.");
  if (!/^[+()\d\s.-]{7,30}$/.test(phone)) throw new Error("Enter a valid phone number.");
  return { name, address, phone };
}

app.post("/api/register", (req, res, next) => {
  try {
    const name = cleanText(req.body.name, 80);
    const email = cleanText(req.body.email, 254).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (name.length < 2) return res.status(400).json({ error: "Name must be at least 2 characters." });
    if (!emailPattern.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: "Password must be between 8 and 128 characters." });
    }

    const users = readCollection("users");
    if (users.some((user) => user.email.toLowerCase() === email)) {
      return res.status(409).json({ error: "An account with that email already exists." });
    }
    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: bcrypt.hashSync(password, 10),
      role: "user",
      createdAt: new Date().toISOString()
    };
    users.push(user);
    writeCollection("users", users);
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
    return res.status(201).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/login", (req, res, next) => {
  try {
    const email = cleanText(req.body.email, 254).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!emailPattern.test(email) || password.length === 0 || password.length > 128) {
      return res.status(400).json({ error: "Enter a valid email and password." });
    }
    const user = readCollection("users").find((entry) => entry.email.toLowerCase() === email);
    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
    return res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/products", (req, res, next) => {
  try {
    const search = cleanText(req.query.search, 100).toLowerCase();
    const category = cleanText(req.query.category, 50).toLowerCase();
    const products = readCollection("products").filter((product) => {
      const matchesSearch = !search ||
        `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(search);
      return matchesSearch && (!category || product.category.toLowerCase() === category);
    });
    return res.json({ products });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/products/:id", (req, res, next) => {
  try {
    const product = readCollection("products").find((entry) => entry.id === req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found." });
    return res.json({ product });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/products", requireAuth, requireAdmin, (req, res, next) => {
  try {
    const productData = validateProduct(req.body);
    const products = readCollection("products");
    const product = { id: crypto.randomUUID(), ...productData, createdAt: new Date().toISOString() };
    products.push(product);
    writeCollection("products", products);
    return res.status(201).json({ product });
  } catch (error) {
    if (error instanceof Error && /^(Product|Category|Description|Enter|Stock|Image)/.test(error.message)) {
      return res.status(400).json({ error: error.message });
    }
    return next(error);
  }
});

app.delete("/api/products/:id", requireAuth, requireAdmin, (req, res, next) => {
  try {
    const products = readCollection("products");
    const remaining = products.filter((product) => product.id !== req.params.id);
    if (remaining.length === products.length) return res.status(404).json({ error: "Product not found." });
    writeCollection("products", remaining);
    return res.json({ message: "Product deleted." });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/orders", requireAuth, (req, res, next) => {
  try {
    const shipping = validateAddress(req.body);
    if (!Array.isArray(req.body.items) || req.body.items.length < 1 || req.body.items.length > 50) {
      return res.status(400).json({ error: "Your cart must contain between 1 and 50 products." });
    }

    const products = readCollection("products");
    const orderItems = [];
    for (const item of req.body.items) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return res.status(400).json({ error: "Each cart item must be an object." });
      }
      const productId = cleanText(item.productId, 100);
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return res.status(400).json({ error: "Each item must have a quantity between 1 and 99." });
      }
      const product = products.find((entry) => entry.id === productId);
      if (!product) return res.status(400).json({ error: "A product in your cart is no longer available." });
      if (quantity > (Number(product.stock) || 0)) {
        return res.status(409).json({ error: `${product.name} does not have enough stock.` });
      }
      const existing = orderItems.find((entry) => entry.productId === product.id);
      if (existing) {
        existing.quantity += quantity;
        if (existing.quantity > product.stock) return res.status(409).json({ error: `${product.name} does not have enough stock.` });
      } else {
        orderItems.push({ productId: product.id, name: product.name, price: product.price, quantity });
      }
    }
    for (const item of orderItems) {
      const product = products.find((entry) => entry.id === item.productId);
      product.stock -= item.quantity;
    }

    const orders = readCollection("orders");
    const order = {
      id: crypto.randomUUID(),
      userId: req.user.id,
      customer: { ...shipping, email: req.user.email },
      items: orderItems,
      total: orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
      status: "Processing",
      createdAt: new Date().toISOString()
    };
    orders.push(order);
    writeCollection("products", products);
    writeCollection("orders", orders);
    return res.status(201).json({ order });
  } catch (error) {
    if (error instanceof Error && /^(Enter)/.test(error.message)) {
      return res.status(400).json({ error: error.message });
    }
    return next(error);
  }
});

app.get("/api/orders", requireAuth, (req, res, next) => {
  try {
    const orders = readCollection("orders");
    return res.json({
      orders: req.user.role === "admin" ? orders : orders.filter((order) => order.userId === req.user.id)
    });
  } catch (error) {
    return next(error);
  }
});

app.use("/api", (_req, res) => res.status(404).json({ error: "API endpoint not found." }));
app.use(express.static(publicDirectory));
app.get("*", (_req, res) => res.sendFile(path.join(publicDirectory, "index.html")));

app.use((error, _req, res, _next) => {
  console.error(error);
  return res.status(500).json({ error: "Something went wrong. Check the server logs and try again." });
});

app.listen(port, () => {
  console.log(`Shop is running at http://localhost:${port}`);
});
