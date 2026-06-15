const form = document.querySelector("#orderForm");
const output = document.querySelector("#formOutput");
const ownerAccessForm = document.querySelector("#ownerAccessForm");
const ownerAccessMessage = document.querySelector("#ownerAccessMessage");
const STORAGE_KEY = "butterPocketRequests";
const OWNER_ACCESS_KEY = "butterPocketOwnerAccess";
const OWNER_CODE = "1234";
const requestChannel =
  "BroadcastChannel" in window ? new BroadcastChannel("butterPocketRequests") : null;

const servicePrices = {
  "Fielding glove": 85,
  "Softball glove": 95,
  "First base mitt": 115,
  "Catcher's mitt": 115,
};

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

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const data = new FormData(form);
  const customerName = data.get("customerName")?.trim() || "Walk-up customer";
  const contact = data.get("contact")?.trim() || "No contact added";
  const gloveType = data.get("gloveType");
  const sport = data.get("sport");
  const position = data.get("position") || "position TBD";
  const age = data.get("age") || "age TBD";
  const closeStyle = data.get("closeStyle");
  const details = data.get("details")?.trim() || "No extra notes";
  const requests = readRequests();
  const request = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    customerName,
    contact,
    gloveType,
    sport,
    position,
    age,
    closeStyle,
    details,
    status: "New",
    price: servicePrices[gloveType] || 85,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  saveRequests([request, ...requests]);
  output.textContent = `${sport} ${gloveType} request preview saved for ${customerName}: ${position}, ${closeStyle}. It is visible on the owner dashboard in this browser.`;
  output.classList.add("is-visible");
  form.reset();
});

ownerAccessForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const data = new FormData(ownerAccessForm);
  const code = data.get("ownerCode")?.trim();

  if (code === OWNER_CODE) {
    sessionStorage.setItem(OWNER_ACCESS_KEY, "true");
    window.location.href = "./dashboard.html";
    return;
  }

  ownerAccessMessage.textContent = "Wrong code. Try again.";
  ownerAccessForm.reset();
});
