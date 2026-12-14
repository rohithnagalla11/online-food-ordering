const API_BASE = "http://127.0.0.1:5000";
const RESTAURANT_ID = 1;
const cart = new Map();

const menuGrid = document.querySelector("#menu-grid");
const statusMessage = document.querySelector("#status-message");
const cartItems = document.querySelector("#cart-items");
const cartEmpty = document.querySelector("#cart-empty");
const cartCount = document.querySelector("#cart-count");
const cartTotal = document.querySelector("#cart-total");
const checkoutForm = document.querySelector("#checkout-form");
const checkoutMessage = document.querySelector("#checkout-message");

const money = value => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2
}).format(value);

function foodEmoji(name) {
  const text = name.toLowerCase();
  if (text.includes("burger")) return "🍔";
  if (text.includes("pizza")) return "🍕";
  if (text.includes("wrap")) return "🌯";
  if (text.includes("fries")) return "🍟";
  if (text.includes("salad")) return "🥗";
  if (text.includes("cake") || text.includes("dessert")) return "🍰";
  if (text.includes("drink") || text.includes("juice")) return "🥤";
  return "🍽️";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

async function loadMenu() {
  try {
    const response = await fetch(`${API_BASE}/menu/${RESTAURANT_ID}`);
    if (!response.ok) throw new Error("Could not load menu.");

    const menu = await response.json();
    statusMessage.textContent = "";

    if (!menu.length) {
      menuGrid.innerHTML = '<div class="empty-menu">No dishes are available right now.</div>';
      return;
    }

    menuGrid.innerHTML = menu.map(dish => `
      <article class="menu-card">
        <div class="dish-art">
          <span class="dish-emoji" aria-hidden="true">${foodEmoji(dish.name)}</span>
        </div>
        <div class="dish-body">
          <h3 class="dish-name">${escapeHtml(dish.name)}</h3>
          <p class="dish-desc">Freshly prepared and ready to enjoy.</p>
          <div class="dish-bottom">
            <span class="dish-price">${money(dish.price)}</span>
            <button class="add-button" type="button"
              aria-label="Add ${escapeHtml(dish.name)} to order"
              data-add="${dish.id}">+</button>
          </div>
        </div>
      </article>
    `).join("");
  } catch {
    statusMessage.textContent =
      "Menu unavailable. Start the Flask server and refresh this page.";
    menuGrid.innerHTML =
      '<div class="empty-menu">Could not connect to the food delivery API.</div>';
  }
}

function renderCart() {
  const items = [...cart.values()];
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  cartCount.textContent = count;
  cartTotal.textContent = money(total);
  cartEmpty.hidden = items.length > 0;

  cartItems.innerHTML = items.map(item => `
    <div class="cart-row">
      <span>${escapeHtml(item.name)} <small>× ${item.quantity}</small></span>
      <span>${money(item.price * item.quantity)}</span>
    </div>
  `).join("");
}

menuGrid.addEventListener("click", async event => {
  const button = event.target.closest("[data-add]");
  if (!button) return;

  button.disabled = true;
  try {
    const response = await fetch(`${API_BASE}/menu/${RESTAURANT_ID}`);
    if (!response.ok) throw new Error();

    const menu = await response.json();
    const dish = menu.find(item => item.id === Number(button.dataset.add));
    if (!dish) throw new Error();

    const existing = cart.get(dish.id);
    cart.set(dish.id, {
      ...dish,
      quantity: (existing?.quantity || 0) + 1
    });
    renderCart();
  } catch {
    statusMessage.textContent = "Could not add that item. Please try again.";
  } finally {
    button.disabled = false;
  }
});

checkoutForm.addEventListener("submit", async event => {
  event.preventDefault();
  checkoutMessage.classList.remove("error");

  if (cart.size === 0) {
    checkoutMessage.textContent = "Add at least one dish before placing your order.";
    checkoutMessage.classList.add("error");
    return;
  }

  const form = new FormData(checkoutForm);
  const payload = {
    customer_name: form.get("customer_name").trim(),
    address: form.get("address").trim(),
    items: [...cart.values()].map(item => ({
      menu_item_id: item.id,
      quantity: item.quantity
    }))
  };

  const button = checkoutForm.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "Placing order…";

  try {
    const response = await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not place your order.");

    checkoutMessage.textContent =
      `Order #${result.order_id} placed! Total: ${money(result.total)}.`;
    cart.clear();
    checkoutForm.reset();
    renderCart();
  } catch (error) {
    checkoutMessage.textContent =
      `${error.message} Make sure the Flask server is running.`;
    checkoutMessage.classList.add("error");
  } finally {
    button.disabled = false;
    button.innerHTML = 'Place your order →';
  }
});

document.querySelector("#year").textContent = new Date().getFullYear();
renderCart();
loadMenu();