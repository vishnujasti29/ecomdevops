require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const { files, readCollection, writeCollection } = require("./store");

fs.mkdirSync(path.dirname(files.products), { recursive: true });

for (const name of ["products", "users", "orders"]) {
  if (!fs.existsSync(files[name])) writeCollection(name, []);
}

const users = readCollection("users");
if (!users.some((user) => user.email === "admin@shop.com")) {
  users.push({
    id: "admin",
    name: "Shop Admin",
    email: "admin@shop.com",
    passwordHash: bcrypt.hashSync("admin123", 10),
    role: "admin",
    createdAt: new Date().toISOString()
  });
  writeCollection("users", users);
}

console.log("JSON data files are ready.");
console.log("Admin login: admin@shop.com / admin123");
