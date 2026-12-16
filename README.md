# Little Shop

A simple e-commerce demo using HTML, CSS, vanilla JavaScript, Express, and JSON files. Express serves the frontend from `public/`; there is no database to install or configure.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

```sh
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). On first start, the app creates the admin account if it is missing. The provided sample products live in `data/products.json`; users and orders are saved in `data/users.json` and `data/orders.json`.

Optional: copy `.env.example` to `.env`, choose a long random `JWT_SECRET`, and set `PORT` if you want to use another port.

## Sample admin login

- Email: `admin@shop.com`
- Password: `admin123`

This is a demo credential. Change it before deploying the app publicly.

## Pages

- `/` — searchable product grid and category filter
- `/product.html?id=p1` — product detail and add to cart
- `/cart.html` — localStorage cart with quantity and remove controls
- `/checkout.html` — shipping details and order placement
- `/login.html` and `/register.html` — account access
- `/admin.html` — admin product management and all orders

## API

- `GET /api/products`, `GET /api/products/:id`
- `POST /api/products`, `DELETE /api/products/:id` (admin)
- `POST /api/register`, `POST /api/login`
- `POST /api/orders`, `GET /api/orders` (authenticated; admin receives all orders)

The browser calls same-origin `/api` endpoints using `fetch()`. Cart contents remain in localStorage. When an authenticated customer checks out, the backend validates the products and quantities, calculates the total from the product JSON file, updates stock, and saves the order. JSON API failures include an `error` message and an appropriate HTTP status.

## Project structure

```text
.
├── auth.js
├── data/
│   ├── orders.json
│   ├── products.json
│   └── users.json
├── public/
│   ├── admin.html
│   ├── app.js
│   ├── cart.html
│   ├── checkout.html
│   ├── index.html
│   ├── login.html
│   ├── product.html
│   ├── register.html
│   └── style.css
├── seed.js
├── server.js
└── store.js
```
