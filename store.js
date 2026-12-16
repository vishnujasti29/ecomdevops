const fs = require("node:fs");
const path = require("node:path");

const dataDirectory = path.join(__dirname, "data");
const files = {
  products: path.join(dataDirectory, "products.json"),
  users: path.join(dataDirectory, "users.json"),
  orders: path.join(dataDirectory, "orders.json")
};

function readCollection(name) {
  const file = files[name];
  if (!file) throw new Error(`Unknown data collection: ${name}`);
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(parsed)) throw new Error(`Invalid JSON data in ${file}: expected an array.`);
  return parsed;
}

function writeCollection(name, collection) {
  const file = files[name];
  if (!file) throw new Error(`Unknown data collection: ${name}`);
  if (!Array.isArray(collection)) throw new Error("JSON collections must be arrays.");
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(collection, null, 2)}\n`, "utf8");
  fs.renameSync(temporary, file);
}

module.exports = { files, readCollection, writeCollection };
