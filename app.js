// Jenkins base URL is configured in serve.py / .env for API proxying.

const VPN_HEALTH_URL =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "/api/vpn-health"
    : "http://ums.staging-we.com/ums/health";
const JENKINS_JOBS_URL =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "/api/jenkins/jobs"
    : null;
const IS_LOCAL_API =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

function jenkinsJobParametersUrl(jobName) {
  return `/api/jenkins/jobs/${encodeURIComponent(jobName)}/parameters`;
}

function jenkinsJobBuildUrl(jobName) {
  return `/api/jenkins/jobs/${encodeURIComponent(jobName)}/build`;
}

function jenkinsQueueUrl(queueId) {
  return `/api/jenkins/queue/${queueId}`;
}

function jenkinsBuildStatusUrl(jobName, buildNumber) {
  return `/api/jenkins/jobs/${encodeURIComponent(jobName)}/builds/${buildNumber}`;
}
const VPN_CHECK_TIMEOUT_MS = 8000;
const VPN_POLL_INTERVAL_MS = 30000;
const JENKINS_POLL_INTERVAL_MS = 60000;
const BUILD_QUEUE_POLL_MS = 2000;
const BUILD_STATUS_POLL_MS = 4000;
const BUILD_TRACKER_TICK_MS = 1000;
const BUILD_SUCCESS_DISMISS_MS = 45000;
const JOB_USAGE_STORAGE_KEY = "test-radar:job-usage:v1";
const MAX_RECENT_JOBS = 8;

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

const categoryJobMatchers = {
  marketplace: {
    "placement-creation": ["PPv2", "Ingrid", "mp-be-suite", "placement"],
    "demand-creation": ["Pricing", "Tesseract", "WFMS", "Vasooli", "demand"],
    "order-creation": ["Payment", "JMeter", "TillGTL", "mp-mobile", "booktruck", "app-core"],
  },
  saas: {
    "fleet-management": [
      "gps",
      "simulation",
      "fueling",
      "fulfillment",
      "vylo-app",
      "vylo-suite",
      "mobile",
      "GpsRenewal",
    ],
    "billing-subscription": [
      "Scheduling",
      "offline-retail",
      "package",
      "foapp",
      "hulk",
      "thor",
      "Renewal",
      "Internal-SaaS",
      "Sanchar",
      "saas-be-suite",
      "saas-be-util",
      "vylo-web",
      "contract",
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
const vpnBanner = document.getElementById("vpn-banner");
const vpnBannerIcon = document.getElementById("vpn-banner-icon");
const vpnBannerText = document.getElementById("vpn-banner-text");
const vpnRetryBtn = document.getElementById("vpn-retry-btn");
const vpnGate = document.getElementById("vpn-gate");
const vpnGateRetryBtn = document.getElementById("vpn-gate-retry");
const buildSheetOverlay = document.getElementById("build-sheet-overlay");
const buildSheetTitle = document.getElementById("build-sheet-title");
const buildSheetLoading = document.getElementById("build-sheet-loading");
const buildSheetError = document.getElementById("build-sheet-error");
const buildForm = document.getElementById("build-form");
const buildParamsContainer = document.getElementById("build-params");
const buildSubmitBtn = document.getElementById("build-submit-btn");
const buildTracker = document.getElementById("build-tracker");
const buildTrackerList = document.getElementById("build-tracker-list");
const buildTrackerCount = document.getElementById("build-tracker-count");
const recentJobsSection = document.getElementById("recent-jobs");
const recentJobsList = document.getElementById("recent-jobs-list");
const recentJobsCount = document.getElementById("recent-jobs-count");

let toastTimer = null;
let vpnConnected = false;
let vpnCheckInProgress = false;
let jenkinsJobsByPath = {};
let jenkinsFetchInProgress = false;
let openSheetContext = null;
let activeBuildJobName = null;
let buildSheetOpen = false;
let trackedBuilds = [];
let buildTrackerTimer = null;
let buildTrackerTickTimer = null;
let pendingBuildParameters = null;

function loadJobUsageHistory() {
  try {
    const raw = localStorage.getItem(JOB_USAGE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveJobUsageHistory(history) {
  localStorage.setItem(JOB_USAGE_STORAGE_KEY, JSON.stringify(history));
}

function inferJobPlatform(jobName) {
  const job = jenkinsJobsByPath[jobName];
  if (job?.platform && job.platform !== "other") return job.platform;

  const lowered = jobName.toLowerCase();
  if (
    lowered.includes("saas") ||
    lowered.includes("vylo") ||
    lowered.includes("sanchar") ||
    lowered.includes("internal-saas")
  ) {
    return "saas";
  }

  return "marketplace";
}

function getJobUsageScore(entry) {
  const daysSince = (Date.now() - entry.lastRunAt) / (1000 * 60 * 60 * 24);
  const recencyBoost = Math.max(0, 7 - daysSince);
  return entry.runCount + recencyBoost;
}

function pruneJobUsageHistory(history) {
  return history
    .slice()
    .sort((a, b) => {
      const scoreDiff = getJobUsageScore(b) - getJobUsageScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      return b.lastRunAt - a.lastRunAt;
    })
    .slice(0, MAX_RECENT_JOBS);
}

function getRecentJobs(limit = MAX_RECENT_JOBS) {
  return pruneJobUsageHistory(loadJobUsageHistory()).slice(0, limit);
}

function recordJobUsage(jobName, parameters = {}) {
  const history = loadJobUsageHistory();
  const existing = history.find((entry) => entry.jobName === jobName);
  const platform = inferJobPlatform(jobName);
  const now = Date.now();

  if (existing) {
    existing.runCount += 1;
    existing.lastRunAt = now;
    existing.platform = platform;
    existing.lastParameters = parameters;
  } else {
    history.push({
      jobName,
      platform,
      runCount: 1,
      lastRunAt: now,
      lastParameters: parameters,
    });
  }

  saveJobUsageHistory(pruneJobUsageHistory(history));
  renderRecentJobs();
}

function formatRecentJobDisplayName(jobName) {
  return (
    jobName
      .replace(/^automation-/i, "")
      .replace(/\s*\([Ss]tage\)\s*$/i, "")
      .trim() || jobName
  );
}

function renderRecentJobs() {
  const jobs = getRecentJobs();
  recentJobsSection.hidden = jobs.length === 0;
  recentJobsCount.textContent = jobs.length ? `(${jobs.length})` : "";

  if (!jobs.length) {
    recentJobsList.innerHTML = "";
    return;
  }

  recentJobsList.innerHTML = jobs
    .map((entry) => {
      const platformLabel = entry.platform === "saas" ? "SAAS" : "Marketplace";
      const when = formatRelativeTime(entry.lastRunAt);
      const runsLabel = entry.runCount > 1 ? `${entry.runCount} runs` : "1 run";
      const displayName = formatRecentJobDisplayName(entry.jobName);
      const tooltip = vpnConnected
        ? `Run ${entry.jobName} again`
        : "Connect VPN first";

      return `
        <button
          class="recent-job-card"
          type="button"
          role="listitem"
          data-recent-job="${escapeHtml(entry.jobName)}"
          ${!vpnConnected ? "disabled" : ""}
          title="${escapeHtml(tooltip)}"
        >
          <span class="recent-job-card__top">
            <span class="recent-job-card__platform">${escapeHtml(platformLabel)}</span>
            <span class="recent-job-card__action">Run</span>
          </span>
          <span class="recent-job-card__name">${escapeHtml(displayName)}</span>
          ${
            displayName !== entry.jobName
              ? `<span class="recent-job-card__full-name">${escapeHtml(entry.jobName)}</span>`
              : ""
          }
          <span class="recent-job-card__meta">${escapeHtml(runsLabel)} · ${escapeHtml(when)}</span>
        </button>
      `;
    })
    .join("");
}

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

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getJobStatus(job) {
  if (!job) return "missing";
  if (!job.lastBuild?.number) return "notbuilt";

  const result = job.lastBuild.result;
  if (result === "SUCCESS") return "success";
  if (result === "FAILURE") return "failure";
  if (result === "UNSTABLE") return "unstable";
  if (result === "ABORTED") return "aborted";
  if (!result) return "running";

  const color = job.color || "";
  if (color.includes("anime") || color.includes("_anime")) return "running";
  if (color.startsWith("red")) return "failure";
  if (color.startsWith("yellow")) return "unstable";
  if (color.startsWith("blue")) return "success";
  if (color.startsWith("disabled")) return "disabled";
  return "unknown";
}

function getJobStatusLabel(status) {
  const labels = {
    success: "Passing",
    failure: "Failed",
    unstable: "Unstable",
    aborted: "Aborted",
    running: "Running",
    notbuilt: "Not built",
    missing: "Not in Jenkins",
    disabled: "Disabled",
    unknown: "Unknown",
  };
  return labels[status] || "Unknown";
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return "Never";

  const diffMs = Date.now() - timestamp;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  return new Date(timestamp).toLocaleDateString();
}

function getPlatformJobs(platform) {
  return Object.values(jenkinsJobsByPath).filter((job) => job.platform === platform);
}

function jobMatchesKeywords(jobName, keywords) {
  const lowered = jobName.toLowerCase();
  return keywords.some((keyword) => lowered.includes(keyword.toLowerCase()));
}

function getCategoryJobs(platform, category) {
  const keywords = categoryJobMatchers[platform]?.[category.id] || [];
  return getPlatformJobs(platform)
    .filter((job) => jobMatchesKeywords(job.name, keywords))
    .map((job) => ({
      job,
      status: getJobStatus(job),
    }));
}

function getCategoryJobStats(platform, category) {
  const jobs = getCategoryJobs(platform, category);
  return jobs.reduce(
    (acc, item) => {
      acc.total += 1;
      acc[item.status] = (acc[item.status] || 0) + 1;
      return acc;
    },
    { total: 0 }
  );
}

function getPlatformJobStats(platform) {
  const platformJobs = getPlatformJobs(platform);
  const matchedPaths = new Set();

  platformData[platform].categories.forEach((category) => {
    getCategoryJobs(platform, category).forEach(({ job }) => matchedPaths.add(job.path));
  });

  const counts = platformJobs.reduce(
    (acc, job) => {
      acc.total += 1;
      const status = getJobStatus(job);
      if (status === "success") acc.passing += 1;
      if (status === "failure" || status === "unstable") acc.failing += 1;
      if (status === "missing" || status === "notbuilt") acc.pending += 1;
      return acc;
    },
    { total: 0, passing: 0, failing: 0, pending: 0 }
  );

  return {
    ...counts,
    jenkinsTotal: platformJobs.length,
    unmappedJobs: platformJobs.filter((job) => !matchedPaths.has(job.path)),
  };
}

function renderJobMeta(job, status) {
  if (status === "missing") {
    return `<span class="job-meta">Not found in Jenkins</span>`;
  }

  if (!job?.lastBuild?.number) {
    return `<span class="job-meta">No builds yet</span>`;
  }

  const buildNumber = job.lastBuild.number;
  const result = job.lastBuild.result || "In progress";
  const when = formatRelativeTime(job.lastBuild.timestamp);

  return `
    <span class="job-meta">#${buildNumber} · ${escapeHtml(result)} · ${escapeHtml(when)}</span>
  `;
}

function renderRunButton(jobName) {
  return `
    <button
      class="job-run-btn"
      type="button"
      data-job-run="${escapeHtml(jobName)}"
      ${!vpnConnected ? "disabled" : ""}
    >
      Run
    </button>
  `;
}

function renderJobCardRow(job, status) {
  const jobName = job?.name || "Unknown job";
  const meta = renderJobMetaInline(job, status);
  const tracked = getTrackedBuildForJob(jobName);
  const trackedClass = tracked && !tracked.done ? " job-card-row--tracked" : "";
  const trackedMeta = tracked ? renderTrackedBuildMeta(tracked) : "";

  return `
    <li class="job-card-row job-card-row--${status}${trackedClass}" data-job-name="${escapeHtml(jobName)}">
      <span class="job-card-row__dot job-card-row__dot--${tracked && !tracked.done ? "running" : status}" aria-hidden="true"></span>
      <div class="job-card-row__info">
        <span class="job-card-row__name">${escapeHtml(jobName)}</span>
        <span class="job-card-row__meta">${escapeHtml(trackedMeta || meta)}</span>
      </div>
      <span class="job-card-row__status job-card-row__status--${tracked && !tracked.done ? "running" : status}">${escapeHtml(tracked ? getBuildPhaseLabel(tracked) : getJobStatusLabel(status))}</span>
      ${renderRunButton(jobName)}
    </li>
  `;
}

function renderCategoryJobsSummary(platform, category) {
  const items = getCategoryJobs(platform, category);
  const total = items.length;

  if (!items.length) {
    return `
      <div class="category-card__jobs">
        <div class="category-card__jobs-head">
          <span class="category-card__jobs-label">Jenkins jobs</span>
          <span class="category-card__jobs-stats">0 jobs</span>
        </div>
        <p class="category-card__jobs-empty">No matching jobs in Jenkins yet.</p>
      </div>
    `;
  }

  return `
    <div class="category-card__jobs">
      <div class="category-card__jobs-head">
        <span class="category-card__jobs-label">Jenkins jobs</span>
        <span class="category-card__jobs-stats">${total} jobs</span>
      </div>
      <ul class="job-card-list">
        ${items.map(({ job, status }) => renderJobCardRow(job, status)).join("")}
      </ul>
    </div>
  `;
}

function renderJobMetaInline(job, status) {
  if (status === "missing") return "Not in Jenkins";
  if (!job?.lastBuild?.number) return "No builds yet";

  const buildNumber = job.lastBuild.number;
  const when = formatRelativeTime(job.lastBuild.timestamp);
  return `#${buildNumber} · ${when}`;
}

function renderJobRowInner(job, status, compact = false) {
  const jobName = job?.name || "Unknown job";
  const jobPath = job?.path || jobName;

  return `
    <span class="job-row__dot" aria-hidden="true"></span>
    <div class="job-row__content">
      <span class="job-row__name">${escapeHtml(jobName)}</span>
      ${jobPath && !compact ? `<span class="job-row__path">${escapeHtml(jobPath)}</span>` : ""}
    </div>
    <span class="job-row__status">${escapeHtml(getJobStatusLabel(status))}</span>
    ${renderJobMeta(job, status)}
  `;
}

function renderJobRow(job, status, compact = false) {
  return `
    <li class="job-row job-row--${status}${compact ? " job-row--compact" : ""}">
      ${renderJobRowInner(job, status, compact)}
    </li>
  `;
}


function renderCategoryCards(platform) {
  const container = document.getElementById(`${platform}-categories`);
  const { categories } = platformData[platform];

  container.innerHTML = categories
    .map((cat) => {
      const jobCount = getCategoryJobs(platform, cat).length;
      return `
    <article
      class="category-card"
      data-platform="${platform}"
      data-category-id="${cat.id}"
    >
      <button
        class="category-card__header"
        type="button"
        data-category-open="${cat.id}"
        aria-label="View use cases for ${escapeHtml(cat.name)}"
      >
        <span class="category-card__name">${cat.name}</span>
        <span class="category-card__count">${jobCount} jobs</span>
        <span class="category-card__desc">${cat.description}</span>
      </button>
      ${renderCategoryJobsSummary(platform, cat)}
    </article>
  `;
    })
    .join("");
}

function renderUnmappedJobs(platform) {
  const stats = getPlatformJobStats(platform);
  if (!stats.unmappedJobs.length) return "";

  return `
    <section class="unmapped-jobs">
      <div class="unmapped-jobs__head">
        <h3 class="unmapped-jobs__title">Other Jenkins jobs</h3>
        <p class="unmapped-jobs__desc">Run any job directly from here.</p>
      </div>
      <ul class="job-card-list job-card-list--panel">
        ${stats.unmappedJobs
          .map((job) => renderJobCardRow(job, getJobStatus(job)))
          .join("")}
      </ul>
    </section>
  `;
}

function updateTabCounts() {
  ["marketplace", "saas"].forEach((platform) => {
    const tab = document.getElementById(`tab-${platform}`);
    const countEl = tab?.querySelector(".tab__count");
    if (!countEl) return;

    const stats = getPlatformJobStats(platform);
    countEl.textContent = `${stats.jenkinsTotal} jobs`;
  });
}

function renderPlatformPanels() {
  ["marketplace", "saas"].forEach((platform) => {
    renderCategoryCards(platform);
    const panel = document.getElementById(`panel-${platform}`);
    const existing = panel.querySelector(".unmapped-jobs");
    if (existing) existing.remove();

    const unmappedHtml = renderUnmappedJobs(platform);
    if (unmappedHtml) {
      panel.insertAdjacentHTML("beforeend", unmappedHtml);
    }
  });

  updateTabCounts();

  if (openSheetContext) {
    openSheet(openSheetContext.platform, openSheetContext.categoryId, { preserveContext: true });
  }
}

function openSheet(platform, categoryId, options = {}) {
  const { label, categories } = platformData[platform];
  const category = categories.find((c) => c.id === categoryId);
  if (!category) return;

  if (!options.preserveContext) {
    openSheetContext = { platform, categoryId };
  }

  const categoryJobs = getCategoryJobs(platform, category);

  sheetPlatform.textContent = label;
  sheetTitle.textContent = category.name;
  sheetBody.innerHTML = `
    <section class="sheet-jobs">
      <div class="sheet-jobs__head">
        <h4 class="sheet-jobs__title">Run a job</h4>
        <span class="sheet-jobs__count">${categoryJobs.length} jobs</span>
      </div>
      <p class="sheet-jobs__hint">Use Run on the dashboard, or run again from here.</p>
      ${
        categoryJobs.length
          ? `<ul class="job-card-list">
              ${categoryJobs.map(({ job, status }) => renderJobCardRow(job, status)).join("")}
            </ul>`
          : `<p class="sheet-jobs__empty">No Jenkins jobs matched this category yet.</p>`
      }
    </section>
    ${category.subcategories
      .map(
        (sub) => `
    <article class="subcategory-card">
      <h4 class="subcategory-card__title">${escapeHtml(sub.name)}</h4>
      <p class="subcategory-card__desc">${escapeHtml(sub.description)}</p>
      <div class="subcategory-card__usecases">
        <p class="subcategory-card__label">Use cases</p>
        <ul>
          ${sub.useCases.map((uc) => `<li>${escapeHtml(uc)}</li>`).join("")}
        </ul>
      </div>
    </article>
  `
      )
      .join("")}
  `;

  sheetOverlay.hidden = false;
  requestAnimationFrame(() => sheetOverlay.classList.add("sheet-overlay--open"));
  document.body.style.overflow = "hidden";
  updateJenkinsButtons();
}

function closeSheet() {
  sheetOverlay.classList.remove("sheet-overlay--open");
  openSheetContext = null;

  if (!buildSheetOpen) {
    document.body.style.overflow = "";
  }

  setTimeout(() => {
    if (!sheetOverlay.classList.contains("sheet-overlay--open")) {
      sheetOverlay.hidden = true;
    }
  }, 300);
}

function showToast(message, type = "success", duration = 4000) {
  toast.textContent = message;
  toast.className = `toast toast--${type}`;
  toast.hidden = false;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, duration);
}

function getTrackedBuildForJob(jobName) {
  return trackedBuilds.find((build) => build.jobName === jobName && !build.dismissed);
}

function formatDuration(ms) {
  if (!ms || ms < 0) return "0s";

  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function getBuildElapsedMs(build) {
  if (build.phase === "running" && build.startedAt) {
    return Math.max(build.elapsedMs || 0, Date.now() - build.startedAt);
  }

  return build.elapsedMs || 0;
}

function getBuildProgressPercent(build) {
  if (build.phase === "done") {
    if (build.result === "SUCCESS") return 100;
    return build.progressPercent || 100;
  }

  if (build.progressPercent) return build.progressPercent;

  if (build.estimatedMs > 0) {
    return Math.min(99, Math.max(3, Math.round((getBuildElapsedMs(build) / build.estimatedMs) * 100)));
  }

  if (build.phase === "queued") return 8;
  return 20;
}

function getBuildPhaseLabel(build) {
  if (build.phase === "queued") return "Queued";
  if (build.phase === "running") return "Running";
  if (build.result === "SUCCESS") return "Passed";
  if (build.result === "FAILURE") return "Failed";
  if (build.result === "UNSTABLE") return "Unstable";
  if (build.result === "ABORTED") return "Cancelled";
  return "Finished";
}

function getBuildStatusLine(build) {
  if (build.phase === "queued") {
    return build.why || "Waiting for an available executor";
  }

  if (build.phase === "running") {
    const elapsed = formatDuration(getBuildElapsedMs(build));
    const percent = getBuildProgressPercent(build);
    const remainingMs =
      build.estimatedMs > 0 ? Math.max(0, build.estimatedMs - getBuildElapsedMs(build)) : 0;

    if (remainingMs > 0) {
      return `${percent}% complete · ${elapsed} elapsed · ~${formatDuration(remainingMs)} remaining`;
    }

    return `${percent}% complete · ${elapsed} elapsed`;
  }

  if (build.result === "SUCCESS") {
    return `Completed in ${formatDuration(build.elapsedMs || build.duration)}`;
  }

  if (build.result === "FAILURE") {
    return "Build failed";
  }

  return build.result || "Build finished";
}

function renderBuildTrackerSteps(build) {
  const steps = [
    { key: "queued", label: "Queued" },
    { key: "running", label: "Running" },
    { key: "done", label: "Done" },
  ];

  const activeIndex =
    build.phase === "queued" ? 0 : build.phase === "running" ? 1 : 2;

  return `
    <ol class="build-tracker__steps" aria-label="Build progress steps">
      ${steps
        .map((step, index) => {
          const state =
            index < activeIndex
              ? "complete"
              : index === activeIndex
                ? "active"
                : "pending";
          return `
            <li class="build-tracker__step build-tracker__step--${state}">
              <span class="build-tracker__step-dot" aria-hidden="true"></span>
              <span class="build-tracker__step-label">${step.label}</span>
            </li>
          `;
        })
        .join("")}
    </ol>
  `;
}

function renderBuildTrackerProgress(build) {
  if (build.phase === "done" && build.result !== "SUCCESS" && build.result !== "FAILURE") {
    return "";
  }

  const percent = getBuildProgressPercent(build);
  const modifier =
    build.done && build.result === "FAILURE" ? " build-tracker__progress--failure" : "";

  return `
    <div class="build-tracker__progress${modifier}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
      <span class="build-tracker__progress-fill" style="width: ${percent}%"></span>
    </div>
  `;
}

function renderTrackedBuildMeta(build) {
  const prefix = build.buildNumber ? `#${build.buildNumber}` : "Build";

  if (build.phase === "queued") {
    return `${prefix} · ${build.why || "Waiting in queue"}`;
  }

  if (build.phase === "running") {
    return `${prefix} · ${getBuildProgressPercent(build)}% · ${formatDuration(getBuildElapsedMs(build))}`;
  }

  if (build.result === "FAILURE") {
    return `${prefix} · Failed`;
  }

  if (build.result === "SUCCESS") {
    return `${prefix} · Passed · ${formatDuration(build.elapsedMs || build.duration)}`;
  }

  return `${prefix} · ${build.result || "Finished"}`;
}

function renderBuildTracker() {
  const visibleBuilds = trackedBuilds.filter((build) => !build.dismissed);
  buildTracker.hidden = visibleBuilds.length === 0;
  buildTrackerCount.textContent = visibleBuilds.length
    ? `${visibleBuilds.filter((build) => !build.done).length} running`
    : "";

  buildTrackerList.innerHTML = visibleBuilds
    .map((build) => {
      const statusClass =
        build.phase === "queued"
          ? "queued"
          : build.phase === "running"
            ? "running"
            : build.result === "SUCCESS"
              ? "success"
              : build.result === "FAILURE"
                ? "failure"
                : "unknown";

      const phaseLabel = getBuildPhaseLabel(build);
      const statusLine = getBuildStatusLine(build);
      const activityLine =
        build.phase === "running" && build.activityLine
          ? `<p class="build-tracker__activity">${escapeHtml(build.activityLine)}</p>`
          : "";

      const resultBanner =
        build.done && build.result === "SUCCESS"
          ? `<div class="build-tracker__success">All checks passed for this run.</div>`
          : "";

      const dismissBtn = build.done
        ? `<button class="build-tracker__dismiss" type="button" data-build-dismiss="${escapeHtml(build.id)}">Dismiss</button>`
        : "";

      return `
        <li class="build-tracker__item build-tracker__item--${statusClass}">
          <div class="build-tracker__item-head">
            <div class="build-tracker__title-row">
              <span class="build-tracker__dot build-tracker__dot--${statusClass}" aria-hidden="true"></span>
              <div class="build-tracker__titles">
                <span class="build-tracker__job">${escapeHtml(build.jobName)}</span>
                <span class="build-tracker__build-no">${build.buildNumber ? `#${build.buildNumber}` : "Queued"}</span>
              </div>
            </div>
            <div class="build-tracker__head-actions">
              <span class="build-tracker__badge build-tracker__badge--${statusClass}">${escapeHtml(phaseLabel)}</span>
              ${dismissBtn}
            </div>
          </div>
          ${renderBuildTrackerSteps(build)}
          ${renderBuildTrackerProgress(build)}
          <p class="build-tracker__meta">${escapeHtml(statusLine)}</p>
          ${activityLine}
          ${resultBanner}
        </li>
      `;
    })
    .join("");

  ensureBuildTrackerTick();
  updateBuildTrackerOffset();
}

function updateBuildTrackerOffset() {
  const visibleBuilds = trackedBuilds.filter((build) => !build.dismissed);
  if (!visibleBuilds.length || buildTracker.hidden) {
    document.documentElement.style.setProperty("--build-tracker-offset", "0px");
    return;
  }

  const height = buildTracker.offsetHeight || 0;
  document.documentElement.style.setProperty("--build-tracker-offset", `${height + 28}px`);
}

function upsertTrackedBuild(build) {
  const index = trackedBuilds.findIndex((item) => item.id === build.id);
  if (index >= 0) {
    trackedBuilds[index] = { ...trackedBuilds[index], ...build };
  } else {
    trackedBuilds.unshift(build);
  }

  renderBuildTracker();
  renderPlatformPanels();
}

function dismissTrackedBuild(buildId) {
  const build = trackedBuilds.find((item) => item.id === buildId);
  if (!build) return;
  build.dismissed = true;
  renderBuildTracker();
  updateBuildTrackerOffset();
  renderPlatformPanels();
}

function createTrackedBuildId(jobName) {
  return `${jobName}-${Date.now()}`;
}

async function pollTrackedBuild(buildId) {
  let build = trackedBuilds.find((item) => item.id === buildId);
  if (!build || build.dismissed || build.done) return;

  try {
    if (build.queueId && !build.buildNumber) {
      const response = await fetch(jenkinsQueueUrl(build.queueId), { cache: "no-store" });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || "Failed to read Jenkins queue");
      }

      if (payload.cancelled) {
        upsertTrackedBuild({
          id: buildId,
          phase: "done",
          done: true,
          result: "ABORTED",
          failureReason: "Build was cancelled in Jenkins queue",
        });
        return;
      }

      upsertTrackedBuild({
        id: buildId,
        why: payload.why,
        buildNumber: payload.buildNumber || build.buildNumber,
        phase: payload.buildNumber ? "running" : "queued",
        startedAt: payload.buildNumber ? Date.now() : build.startedAt,
      });

      build = trackedBuilds.find((item) => item.id === buildId);
      if (!build?.buildNumber) return;
    }

    if (!build.buildNumber) return;

    const response = await fetch(
      jenkinsBuildStatusUrl(build.jobName, build.buildNumber),
      { cache: "no-store" }
    );
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || "Failed to read build status");
    }

    upsertTrackedBuild({
      id: buildId,
      buildNumber: payload.number,
      phase: payload.building ? "running" : "done",
      done: !payload.building,
      result: payload.result,
      elapsedMs: payload.duration,
      estimatedMs: payload.estimatedDuration,
      progressPercent: payload.progressPercent,
      activityLine: payload.activityLine || build.activityLine,
      failureReason: payload.failureReason || build.failureReason,
      startedAt:
        build.startedAt ||
        (payload.timestamp ? Date.now() - (payload.duration || 0) : Date.now()),
    });

    if (payload.building) return;

    fetchJenkinsJobs();

    if (payload.result === "SUCCESS") {
      setTimeout(() => {
        const finished = trackedBuilds.find((item) => item.id === buildId);
        if (finished && !finished.dismissed) {
          finished.dismissed = true;
          renderBuildTracker();
          renderPlatformPanels();
        }
      }, BUILD_SUCCESS_DISMISS_MS);
    }
  } catch (error) {
    upsertTrackedBuild({
      id: buildId,
      phase: "done",
      done: true,
      result: "FAILURE",
      failureReason: error.message || "Failed to track build",
    });
    showToast(error.message || "Failed to track build progress", "error");
  }
}

function pollTrackedBuilds() {
  trackedBuilds
    .filter((build) => !build.dismissed && !build.done)
    .forEach((build) => {
      pollTrackedBuild(build.id);
    });
}

function ensureBuildTrackerTick() {
  const hasRunning = trackedBuilds.some((build) => !build.dismissed && !build.done);

  if (hasRunning && !buildTrackerTickTimer) {
    buildTrackerTickTimer = setInterval(() => {
      const stillRunning = trackedBuilds.some((build) => !build.dismissed && !build.done);
      if (!stillRunning) {
        clearInterval(buildTrackerTickTimer);
        buildTrackerTickTimer = null;
        return;
      }

      renderBuildTracker();
    }, BUILD_TRACKER_TICK_MS);
  }

  if (!hasRunning && buildTrackerTickTimer) {
    clearInterval(buildTrackerTickTimer);
    buildTrackerTickTimer = null;
  }
}

function startBuildTracking(jobName, queueId) {
  const buildId = createTrackedBuildId(jobName);
  upsertTrackedBuild({
    id: buildId,
    jobName,
    queueId,
    phase: "queued",
    done: false,
    dismissed: false,
  });

  pollTrackedBuild(buildId);

  if (!buildTrackerTimer) {
    buildTrackerTimer = setInterval(pollTrackedBuilds, BUILD_STATUS_POLL_MS);
  }
}

async function checkVpnConnection() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), VPN_CHECK_TIMEOUT_MS);

  try {
    const response = await fetch(VPN_HEALTH_URL, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

function updateVpnBanner(state) {
  vpnBanner.hidden = false;
  vpnBanner.className = `vpn-banner vpn-banner--compact vpn-banner--${state}`;

  if (state === "checking") {
    vpnBannerIcon.textContent = "⏳";
    vpnBannerText.textContent = "Checking VPN…";
    vpnRetryBtn.hidden = true;
    updateVpnGate("checking");
    return;
  }

  if (state === "connected") {
    vpnBannerIcon.textContent = "✓";
    vpnBannerText.textContent = "VPN connected";
    vpnRetryBtn.hidden = true;
    updateVpnGate("connected");
    return;
  }

  vpnBannerIcon.textContent = "⚠";
  vpnBannerText.textContent = "VPN not connected";
  vpnRetryBtn.hidden = false;
  updateVpnGate("disconnected");
}

function updateVpnGate(state) {
  if (!vpnGate) return;

  const showGate = state === "disconnected";
  vpnGate.hidden = !showGate;
  document.querySelector(".tab-layout")?.classList.toggle("tab-layout--blocked", showGate);
}

function updateRunButtons() {
  document.querySelectorAll(".job-run-btn[data-job-run]").forEach((btn) => {
    btn.disabled = !vpnConnected;
    btn.title = vpnConnected ? "Run this job" : "Connect VPN first";
  });

  document.querySelectorAll(".recent-job-card[data-recent-job]").forEach((btn) => {
    btn.disabled = !vpnConnected;
    btn.title = vpnConnected ? "Run this job again" : "Connect VPN first";
  });
}

function updateJenkinsButtons() {
  updateRunButtons();
}

async function fetchJenkinsJobs() {
  if (!JENKINS_JOBS_URL || !vpnConnected || jenkinsFetchInProgress) {
    return false;
  }

  jenkinsFetchInProgress = true;

  try {
    const response = await fetch(JENKINS_JOBS_URL, { cache: "no-store" });
    if (!response.ok) return false;

    const payload = await response.json();
    jenkinsJobsByPath = Object.fromEntries((payload.jobs || []).map((job) => [job.path, job]));
    renderPlatformPanels();
    renderRecentJobs();
    return true;
  } catch {
    return false;
  } finally {
    jenkinsFetchInProgress = false;
  }
}

async function refreshVpnStatus() {
  if (vpnCheckInProgress) return;
  vpnCheckInProgress = true;
  vpnRetryBtn.disabled = true;
  updateVpnBanner("checking");

  try {
    vpnConnected = await checkVpnConnection();
    updateVpnBanner(vpnConnected ? "connected" : "disconnected");
    updateJenkinsButtons();

    if (vpnConnected) {
      await fetchJenkinsJobs();
    } else {
      jenkinsJobsByPath = {};
      renderPlatformPanels();
    }
  } finally {
    vpnCheckInProgress = false;
    vpnRetryBtn.disabled = false;
  }
}

function openBuildSheet(jobName, options = {}) {
  if (!vpnConnected) {
    showToast("Connect VPN before running Jenkins jobs.", "error");
    return;
  }

  if (!IS_LOCAL_API) {
    showToast("Run job API is only available via the local dev server.", "error");
    return;
  }

  activeBuildJobName = jobName;
  pendingBuildParameters = options.savedParameters || null;
  buildSheetOpen = true;
  buildSheetTitle.textContent = jobName;
  buildSheetLoading.hidden = false;
  buildSheetError.hidden = true;
  buildForm.hidden = true;
  buildParamsContainer.innerHTML = "";
  buildSubmitBtn.disabled = false;
  buildSubmitBtn.textContent = "Run job";

  buildSheetOverlay.hidden = false;
  requestAnimationFrame(() => buildSheetOverlay.classList.add("sheet-overlay--open"));
  document.body.style.overflow = "hidden";

  loadBuildParameters(jobName);
}

function closeBuildSheet() {
  buildSheetOverlay.classList.remove("sheet-overlay--open");
  buildSheetOpen = false;
  activeBuildJobName = null;
  pendingBuildParameters = null;

  if (sheetOverlay.hidden || !sheetOverlay.classList.contains("sheet-overlay--open")) {
    document.body.style.overflow = "";
  }

  setTimeout(() => {
    if (!buildSheetOverlay.classList.contains("sheet-overlay--open")) {
      buildSheetOverlay.hidden = true;
    }
  }, 300);
}

function renderBuildParameterField(param) {
  const fieldId = `build-param-${param.name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const label = escapeHtml(param.name);
  const description = param.description ? `<p class="build-field__desc">${escapeHtml(param.description)}</p>` : "";
  const required = param.required ? "required" : "";
  const defaultValue = param.defaultValue ?? "";

  if (param.choices?.length) {
    return `
      <label class="build-field" for="${fieldId}">
        <span class="build-field__label">${label}</span>
        ${description}
        <select class="build-field__input" id="${fieldId}" name="${escapeHtml(param.name)}" ${required}>
          ${param.choices
            .map(
              (choice) =>
                `<option value="${escapeHtml(choice)}"${String(choice) === String(defaultValue) ? " selected" : ""}>${escapeHtml(choice)}</option>`
            )
            .join("")}
        </select>
      </label>
    `;
  }

  const inputType = param.sensitive ? "password" : "text";

  return `
    <label class="build-field" for="${fieldId}">
      <span class="build-field__label">${label}</span>
      ${description}
      <input
        class="build-field__input"
        id="${fieldId}"
        name="${escapeHtml(param.name)}"
        type="${inputType}"
        value="${escapeHtml(defaultValue)}"
        ${required}
      />
    </label>
  `;
}

function applySavedBuildParameters(parameters) {
  if (!parameters || !buildForm) return;

  Object.entries(parameters).forEach(([name, value]) => {
    const field = buildForm.elements.namedItem(name);
    if (field && "value" in field) {
      field.value = value;
    }
  });
}

async function loadBuildParameters(jobName) {
  try {
    const response = await fetch(jenkinsJobParametersUrl(jobName), { cache: "no-store" });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || "Failed to load build parameters");
    }

    buildSheetLoading.hidden = true;

    if (!payload.parameters?.length) {
      buildParamsContainer.innerHTML =
        '<p class="build-form__empty">This job has no build parameters. Click run to queue the build.</p>';
    } else {
      buildParamsContainer.innerHTML = payload.parameters
        .map((param) => renderBuildParameterField(param))
        .join("");
    }

    buildForm.hidden = false;
    applySavedBuildParameters(pendingBuildParameters);
  } catch (error) {
    buildSheetLoading.hidden = true;
    buildSheetError.hidden = false;
    buildSheetError.textContent = error.message || "Failed to load build parameters.";
  }
}

async function submitBuildForm(event) {
  event.preventDefault();

  if (!activeBuildJobName || !vpnConnected) return;

  const formData = new FormData(buildForm);
  const parameters = {};

  for (const [name, value] of formData.entries()) {
    parameters[name] = value;
  }

  buildSubmitBtn.disabled = true;
  buildSubmitBtn.textContent = "Queuing…";

  try {
    const response = await fetch(jenkinsJobBuildUrl(activeBuildJobName), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parameters }),
    });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || "Failed to queue build");
    }

    const queuedJobName = activeBuildJobName;
    recordJobUsage(queuedJobName, parameters);
    closeBuildSheet();

    if (payload.queueId && queuedJobName) {
      startBuildTracking(queuedJobName, payload.queueId);
    } else {
      setTimeout(() => fetchJenkinsJobs(), 1500);
    }
  } catch (error) {
    showToast(error.message || "Failed to queue build", "error");
    buildSubmitBtn.disabled = false;
    buildSubmitBtn.textContent = "Run job";
  }
}

function promptRunJob(jobName, options = {}) {
  openBuildSheet(jobName, options);
}

function openRecentJob(jobName) {
  const entry = loadJobUsageHistory().find((item) => item.jobName === jobName);
  openBuildSheet(jobName, { savedParameters: entry?.lastParameters || null });

  if (entry?.platform && panels[entry.platform]) {
    switchTab(entry.platform);
  }
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

document.addEventListener("click", (e) => {
  const runBtn = e.target.closest(".job-run-btn[data-job-run]");
  if (runBtn) {
    e.stopPropagation();
    promptRunJob(runBtn.dataset.jobRun);
    return;
  }

  const recentJobBtn = e.target.closest(".recent-job-card[data-recent-job]");
  if (recentJobBtn) {
    openRecentJob(recentJobBtn.dataset.recentJob);
    return;
  }

  const categoryOpen = e.target.closest("[data-category-open]");
  if (categoryOpen) {
    const card = categoryOpen.closest(".category-card");
    if (card) {
      openSheet(card.dataset.platform, card.dataset.categoryId);
    }
    return;
  }

  if (e.target.closest("[data-sheet-close]")) {
    closeSheet();
    return;
  }

  if (e.target.closest("[data-build-sheet-close]")) {
    closeBuildSheet();
    return;
  }

  const dismissBtn = e.target.closest("[data-build-dismiss]");
  if (dismissBtn) {
    dismissTrackedBuild(dismissBtn.dataset.buildDismiss);
    return;
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (buildSheetOpen) {
      closeBuildSheet();
      return;
    }

    if (!sheetOverlay.hidden) {
      closeSheet();
    }
  }
});

vpnRetryBtn.addEventListener("click", refreshVpnStatus);
vpnGateRetryBtn?.addEventListener("click", refreshVpnStatus);
buildForm.addEventListener("submit", submitBuildForm);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    refreshVpnStatus();
  }
});

renderPlatformPanels();
renderRecentJobs();
refreshVpnStatus();
setInterval(refreshVpnStatus, VPN_POLL_INTERVAL_MS);
setInterval(() => {
  if (vpnConnected) fetchJenkinsJobs();
}, JENKINS_POLL_INTERVAL_MS);
