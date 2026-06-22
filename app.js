// Update JENKINS_BASE_URL to your Jenkins instance
const JENKINS_BASE_URL = "https://jenkins.example.com";

const platformData = {
  marketplace: {
    label: "Marketplace",
    categories: [
      {
        id: "placement-creation",
        name: "Placement Creation",
        description: "Create and manage freight placements across routes and payment flows.",
        icon: "📦",
        subcategories: [
          {
            id: "placement-gurgaon-jaisalmer",
            name: "Placement with Gurgaon ↔ Jaisalmer Lane",
            description: "Route-based placement between Gurgaon and Jaisalmer (both directions).",
            useCases: [
              "Create placement from Gurgaon to Jaisalmer",
              "Create placement from Jaisalmer to Gurgaon",
              "Validate lane-specific pricing and availability",
              "Confirm bid acceptance on both route directions",
            ],
            jenkinsJob: "marketplace/placement-gurgaon-jaisalmer",
          },
          {
            id: "placement-token-flow",
            name: "Placement with Token Flow",
            description: "Placement process where token/advance is required.",
            useCases: [
              "Initiate placement with token payment",
              "Verify token deduction before confirmation",
              "Handle partial token and balance settlement",
              "Reject placement when token payment fails",
            ],
            jenkinsJob: "marketplace/placement-with-token",
          },
          {
            id: "placement-no-token",
            name: "Placement without Token Flow",
            description: "Placement process without token/advance.",
            useCases: [
              "Create placement without upfront token",
              "Skip token validation during booking",
              "Complete placement on direct payment terms",
              "Cancel placement without token refund flow",
            ],
            jenkinsJob: "marketplace/placement-without-token",
          },
        ],
      },
      {
        id: "demand-creation",
        name: "Demand Creation",
        description: "Generate transport demand using saved or Google-sourced addresses.",
        icon: "📍",
        subcategories: [
          {
            id: "demand-saved-address",
            name: "Demand Creation with Saved Address",
            description: "Demand generated using pre-saved address in system.",
            useCases: [
              "Select saved pickup address from address book",
              "Select saved drop address from address book",
              "Auto-fill contact and landmark from saved profile",
              "Edit saved address inline before demand submit",
            ],
            jenkinsJob: "marketplace/demand-saved-address",
          },
          {
            id: "demand-google-address",
            name: "Demand Creation with Google Address",
            description: "Demand generated using Google location/address input.",
            useCases: [
              "Search pickup via Google Places autocomplete",
              "Search drop via Google Places autocomplete",
              "Pin exact location on Google map picker",
              "Validate geocoded coordinates before demand creation",
            ],
            jenkinsJob: "marketplace/demand-google-address",
          },
        ],
      },
      {
        id: "order-creation",
        name: "Order Creation",
        description: "Place orders for GPS devices, sensors, and FASTag services.",
        icon: "🛒",
        subcategories: [
          {
            id: "order-gps-pro",
            name: "Order Creation for GPS PRO",
            description: "Order placement for GPS PRO device/service.",
            useCases: [
              "Create new GPS PRO hardware order",
              "Attach GPS PRO to vehicle profile",
              "Validate SKU and warranty selection",
              "Track order status through fulfillment",
            ],
            jenkinsJob: "marketplace/order-gps-pro",
          },
          {
            id: "order-gps-diesel",
            name: "Order Creation for GPS with Diesel Sensor",
            description: "Order placement for GPS integrated with diesel sensor.",
            useCases: [
              "Order GPS kit bundled with diesel sensor",
              "Configure fuel monitoring during installation",
              "Validate sensor compatibility with vehicle type",
              "Run post-install diesel level calibration",
            ],
            jenkinsJob: "marketplace/order-gps-diesel-sensor",
          },
          {
            id: "order-fastag",
            name: "Order Creation for FASTag",
            description: "Order creation for FASTag service.",
            useCases: [
              "Create FASTag issuance request",
              "Link FASTag to registered vehicle RC",
              "Process KYC and wallet top-up",
              "Activate tag after successful delivery",
            ],
            jenkinsJob: "marketplace/order-fastag",
          },
        ],
      },
    ],
  },
  saas: {
    label: "SAAS",
    categories: [
      {
        id: "fleet-management",
        name: "Fleet Management",
        description: "Manage vehicles, drivers, and real-time fleet operations on the SAAS platform.",
        icon: "🚛",
        subcategories: [
          {
            id: "vehicle-onboarding",
            name: "Vehicle Onboarding",
            description: "Onboard new vehicles with documents, device mapping, and compliance checks.",
            useCases: [
              "Register vehicle with RC and insurance upload",
              "Map GPS device to vehicle inventory",
              "Assign default driver and operating lane",
              "Activate vehicle after document verification",
            ],
            jenkinsJob: "saas/vehicle-onboarding",
          },
          {
            id: "driver-assignment",
            name: "Driver Assignment & Tracking",
            description: "Assign drivers to trips and monitor live trip execution.",
            useCases: [
              "Assign driver to active placement",
              "Reassign driver on trip cancellation",
              "Track live location during in-transit phase",
              "Close trip with POD and delivery confirmation",
            ],
            jenkinsJob: "saas/driver-assignment-tracking",
          },
        ],
      },
      {
        id: "billing-subscription",
        name: "Billing & Subscription",
        description: "Handle SAAS plans, invoicing, renewals, and payment lifecycle.",
        icon: "💳",
        subcategories: [
          {
            id: "plan-upgrade",
            name: "Plan Upgrade & Downgrade",
            description: "Change subscription tier with prorated billing adjustments.",
            useCases: [
              "Upgrade from basic to premium plan mid-cycle",
              "Downgrade plan with feature access rollback",
              "Apply prorated credit on plan change",
              "Send plan change confirmation notification",
            ],
            jenkinsJob: "saas/plan-upgrade-downgrade",
          },
          {
            id: "invoice-payment",
            name: "Invoice & Payment Retry",
            description: "Generate invoices and handle failed payment recovery flows.",
            useCases: [
              "Generate monthly SAAS invoice for tenant",
              "Retry failed card payment automatically",
              "Suspend account after payment grace period",
              "Restore access after successful payment",
            ],
            jenkinsJob: "saas/invoice-payment-retry",
          },
        ],
      },
    ],
  },
};

const tabs = document.querySelectorAll(".tab");
const panels = {
  marketplace: document.getElementById("panel-marketplace"),
  saas: document.getElementById("panel-saas"),
};

const sheetOverlay = document.getElementById("sheet-overlay");
const sheetPlatform = document.getElementById("sheet-platform");
const sheetTitle = document.getElementById("sheet-title");
const sheetBody = document.getElementById("sheet-body");
const toast = document.getElementById("toast");

let toastTimer = null;

function switchTab(name) {
  tabs.forEach((tab) => {
    const isActive = tab.dataset.tab === name;
    tab.classList.toggle("tab--active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  Object.entries(panels).forEach(([key, panel]) => {
    const isActive = key === name;
    panel.classList.toggle("tab-panel--active", isActive);
    panel.hidden = !isActive;
  });

  closeSheet();
}

function renderCategoryCards(platform) {
  const container = document.getElementById(`${platform}-categories`);
  const { categories } = platformData[platform];

  container.innerHTML = categories
    .map(
      (cat) => `
    <button
      class="category-card"
      type="button"
      data-platform="${platform}"
      data-category-id="${cat.id}"
    >
      <span class="category-card__icon" aria-hidden="true">${cat.icon}</span>
      <span class="category-card__name">${cat.name}</span>
      <span class="category-card__count">${cat.subcategories.length} subcategories</span>
      <span class="category-card__desc">${cat.description}</span>
    </button>
  `
    )
    .join("");
}

function openSheet(platform, categoryId) {
  const { label, categories } = platformData[platform];
  const category = categories.find((c) => c.id === categoryId);
  if (!category) return;

  sheetPlatform.textContent = label;
  sheetTitle.textContent = category.name;
  sheetBody.innerHTML = category.subcategories
    .map(
      (sub) => `
    <article class="subcategory-card">
      <h4 class="subcategory-card__title">${sub.name}</h4>
      <p class="subcategory-card__desc">${sub.description}</p>
      <div class="subcategory-card__usecases">
        <p class="subcategory-card__label">Use cases</p>
        <ul>
          ${sub.useCases.map((uc) => `<li>${uc}</li>`).join("")}
        </ul>
      </div>
      <button
        class="jenkins-btn"
        type="button"
        data-jenkins-job="${sub.jenkinsJob}"
        data-subcategory-name="${sub.name}"
      >
        <span class="jenkins-btn__icon" aria-hidden="true">▶</span>
        Run Jenkins Job
      </button>
    </article>
  `
    )
    .join("");

  sheetOverlay.hidden = false;
  requestAnimationFrame(() => sheetOverlay.classList.add("sheet-overlay--open"));
  document.body.style.overflow = "hidden";
}

function closeSheet() {
  sheetOverlay.classList.remove("sheet-overlay--open");
  document.body.style.overflow = "";
  setTimeout(() => {
    if (!sheetOverlay.classList.contains("sheet-overlay--open")) {
      sheetOverlay.hidden = true;
    }
  }, 300);
}

function showToast(message, type = "success") {
  toast.textContent = message;
  toast.className = `toast toast--${type}`;
  toast.hidden = false;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 4000);
}

function triggerJenkinsJob(jobPath, subcategoryName) {
  const jobUrl = `${JENKINS_BASE_URL}/job/${jobPath.split("/").map(encodeURIComponent).join("/job/")}/build`;

  showToast(`Triggering Jenkins job for "${subcategoryName}"…`);

  // Opens Jenkins build page — replace with buildWithParameters API call if you have a backend proxy
  window.open(jobUrl, "_blank", "noopener,noreferrer");
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

document.addEventListener("click", (e) => {
  const card = e.target.closest(".category-card");
  if (card) {
    openSheet(card.dataset.platform, card.dataset.categoryId);
    return;
  }

  if (e.target.closest("[data-sheet-close]")) {
    closeSheet();
    return;
  }

  const jenkinsBtn = e.target.closest(".jenkins-btn");
  if (jenkinsBtn) {
    triggerJenkinsJob(jenkinsBtn.dataset.jenkinsJob, jenkinsBtn.dataset.subcategoryName);
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !sheetOverlay.hidden) {
    closeSheet();
  }
});

renderCategoryCards("marketplace");
renderCategoryCards("saas");
