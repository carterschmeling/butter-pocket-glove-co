const STORAGE_KEY = "butterPocketRequests";
const OWNER_ACCESS_KEY = "butterPocketOwnerAccess";
const OWNER_CODE = "1234";
const statuses = ["New", "Checked in", "In progress", "Ready to ship", "Completed"];
const requestChannel =
  "BroadcastChannel" in window ? new BroadcastChannel("butterPocketRequests") : null;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const elements = {
  body: document.body,
  lock: document.querySelector("#dashboardLock"),
  lockForm: document.querySelector("#dashboardLockForm"),
  lockMessage: document.querySelector("#dashboardLockMessage"),
  total: document.querySelector("#totalRequests"),
  fresh: document.querySelector("#newRequests"),
  active: document.querySelector("#activeRequests"),
  value: document.querySelector("#estimatedValue"),
  updated: document.querySelector("#lastUpdated"),
  bars: document.querySelector("#pipelineBars"),
  rows: document.querySelector("#requestRows"),
  empty: document.querySelector("#emptyState"),
  filter: document.querySelector("#statusFilter"),
  exportCsv: document.querySelector("#exportCsv"),
  clearCompleted: document.querySelector("#clearCompleted"),
  lockDashboard: document.querySelector("#lockDashboard"),
};

function hasDashboardAccess() {
  return sessionStorage.getItem(OWNER_ACCESS_KEY) === "true";
}

function unlockDashboard() {
  sessionStorage.setItem(OWNER_ACCESS_KEY, "true");
  elements.body.classList.remove("is-locked");
  render();
}

elements.lockForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const data = new FormData(elements.lockForm);
  const code = data.get("dashboardCode")?.trim();

  if (code === OWNER_CODE) {
    unlockDashboard();
    return;
  }

  elements.lockMessage.textContent = "Wrong code. Try again.";
  elements.lockForm.reset();
});

function readRequests() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRequests(requests) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  requestChannel?.postMessage({ type: "requests-updated" });
}

function formatDate(value) {
  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function setText(node, text) {
  node.textContent = text;
}

function renderMetrics(requests) {
  const active = requests.filter((request) =>
    ["Checked in", "In progress", "Ready to ship"].includes(request.status)
  );
  const value = requests
    .filter((request) => request.status !== "Completed")
    .reduce((sum, request) => sum + Number(request.price || 0), 0);

  setText(elements.total, requests.length);
  setText(elements.fresh, requests.filter((request) => request.status === "New").length);
  setText(elements.active, active.length);
  setText(elements.value, money.format(value));
  setText(
    elements.updated,
    requests.length ? `Last updated ${formatDate(requests[0].updatedAt)}` : "Waiting for requests"
  );
}

function renderPipeline(requests) {
  const max = Math.max(1, ...statuses.map((status) => requests.filter((request) => request.status === status).length));
  elements.bars.replaceChildren();

  statuses.forEach((status) => {
    const count = requests.filter((request) => request.status === status).length;
    const item = document.createElement("div");
    item.className = "pipeline-row";

    const label = document.createElement("span");
    label.textContent = status;

    const track = document.createElement("div");
    track.className = "pipeline-track";
    const bar = document.createElement("div");
    bar.style.width = `${Math.max(6, (count / max) * 100)}%`;
    track.append(bar);

    const number = document.createElement("strong");
    number.textContent = count;

    item.append(label, track, number);
    elements.bars.append(item);
  });
}

function renderRows(requests) {
  const filter = elements.filter.value;
  const visible =
    filter === "All" ? requests : requests.filter((request) => request.status === filter);

  elements.rows.replaceChildren();
  elements.empty.classList.toggle("is-visible", visible.length === 0);

  visible.forEach((request) => {
    const row = document.createElement("tr");

    const customer = document.createElement("td");
    const customerName = document.createElement("strong");
    customerName.textContent = request.customerName;
    const contact = document.createElement("span");
    contact.textContent = request.contact;
    customer.append(customerName, contact);

    const glove = document.createElement("td");
    const gloveName = document.createElement("strong");
    gloveName.textContent = `${request.sport} ${request.gloveType}`;
    const position = document.createElement("span");
    position.textContent = `${request.position}, age ${request.age}`;
    glove.append(gloveName, position);

    const details = document.createElement("td");
    const close = document.createElement("strong");
    close.textContent = request.closeStyle;
    const notes = document.createElement("span");
    notes.textContent = request.details;
    details.append(close, notes);

    const price = document.createElement("td");
    price.textContent = money.format(Number(request.price || 0));

    const status = document.createElement("td");
    const select = document.createElement("select");
    select.dataset.id = request.id;
    statuses.forEach((statusName) => {
      const option = document.createElement("option");
      option.value = statusName;
      option.textContent = statusName;
      option.selected = request.status === statusName;
      select.append(option);
    });
    status.append(select);

    const actions = document.createElement("td");
    const remove = document.createElement("button");
    remove.className = "text-button";
    remove.type = "button";
    remove.dataset.remove = request.id;
    remove.textContent = "Delete";
    actions.append(remove);

    row.append(customer, glove, details, price, status, actions);
    elements.rows.append(row);
  });
}

function render() {
  const requests = readRequests();
  renderMetrics(requests);
  renderPipeline(requests);
  renderRows(requests);
}

function updateStatus(id, status) {
  const requests = readRequests().map((request) =>
    request.id === id ? { ...request, status, updatedAt: new Date().toISOString() } : request
  );
  saveRequests(requests);
  render();
}

function removeRequest(id) {
  saveRequests(readRequests().filter((request) => request.id !== id));
  render();
}

function exportCsv() {
  const requests = readRequests();
  const headers = [
    "Customer",
    "Contact",
    "Sport",
    "Glove Type",
    "Position",
    "Age",
    "Close Style",
    "Details",
    "Status",
    "Value",
    "Created",
  ];
  const rows = requests.map((request) => [
    request.customerName,
    request.contact,
    request.sport,
    request.gloveType,
    request.position,
    request.age,
    request.closeStyle,
    request.details,
    request.status,
    request.price,
    request.createdAt,
  ]);
  const csv = [headers, ...rows]
    .map((row) =>
      row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")
    )
    .join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "butter-pocket-requests.csv";
  link.click();
  URL.revokeObjectURL(url);
}

elements.filter.addEventListener("change", render);
elements.rows.addEventListener("change", (event) => {
  if (event.target.matches("select[data-id]")) {
    updateStatus(event.target.dataset.id, event.target.value);
  }
});
elements.rows.addEventListener("click", (event) => {
  if (event.target.matches("button[data-remove]")) {
    removeRequest(event.target.dataset.remove);
  }
});
elements.exportCsv.addEventListener("click", exportCsv);
elements.clearCompleted.addEventListener("click", () => {
  saveRequests(readRequests().filter((request) => request.status !== "Completed"));
  render();
});
elements.lockDashboard.addEventListener("click", () => {
  sessionStorage.removeItem(OWNER_ACCESS_KEY);
  elements.body.classList.add("is-locked");
  elements.lockForm.reset();
});

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY) render();
});
requestChannel?.addEventListener("message", render);
setInterval(render, 3000);

if (hasDashboardAccess()) {
  elements.body.classList.remove("is-locked");
  render();
}
