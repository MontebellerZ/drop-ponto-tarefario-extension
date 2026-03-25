const USERNAME_STORAGE_KEY = "savedUsername";
const PERIOD_STORAGE_KEY = "selectedPeriod";
const MONTH_OPTIONS = [
  { value: "01", label: "Janeiro" },
  { value: "02", label: "Fevereiro" },
  { value: "03", label: "Marco" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Maio" },
  { value: "06", label: "Junho" },
  { value: "07", label: "Julho" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" },
  { value: "11", label: "Novembro" },
  { value: "12", label: "Dezembro" },
];

const transferBtn = document.getElementById("transferBtn");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const monthSelect = document.getElementById("month");
const yearSelect = document.getElementById("year");
const statusEl = document.getElementById("status");

function setStatus(message, type = "") {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`.trim();
}

async function restoreUsername() {
  const stored = await chrome.storage.local.get(USERNAME_STORAGE_KEY);
  usernameInput.value = stored[USERNAME_STORAGE_KEY] || "";
}

function getDefaultPeriod() {
  const now = new Date();

  return {
    month: String(now.getMonth() + 1).padStart(2, "0"),
    year: String(now.getFullYear()),
  };
}

function populatePeriodSelectors() {
  monthSelect.replaceChildren(
    ...MONTH_OPTIONS.map(({ value, label }) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      return option;
    })
  );

  const currentYear = new Date().getFullYear();
  const yearOptions = [];

  for (let year = currentYear - 1; year <= currentYear + 2; year += 1) {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    yearOptions.push(option);
  }

  yearSelect.replaceChildren(...yearOptions);
}

async function restorePeriod() {
  const stored = await chrome.storage.local.get(PERIOD_STORAGE_KEY);
  const defaultPeriod = getDefaultPeriod();
  const period = stored[PERIOD_STORAGE_KEY] || defaultPeriod;

  monthSelect.value = period.month || defaultPeriod.month;
  yearSelect.value = period.year || defaultPeriod.year;
}

async function transfer() {
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  const month = monthSelect.value;
  const year = yearSelect.value;

  if (!username) {
    setStatus("Informe o usuario para continuar.", "error");
    usernameInput.focus();
    return;
  }

  if (!password) {
    setStatus("Informe a senha para continuar.", "error");
    passwordInput.focus();
    return;
  }

  if (!month || !year) {
    setStatus("Selecione o mes e o ano para continuar.", "error");
    monthSelect.focus();
    return;
  }

  transferBtn.disabled = true;
  setStatus("Buscando dados e entrando no sistema de ponto...");

  try {
    await chrome.storage.local.set({ [USERNAME_STORAGE_KEY]: username });
    await chrome.storage.local.set({
      [PERIOD_STORAGE_KEY]: {
        month,
        year,
      },
    });

    const response = await chrome.runtime.sendMessage({
      type: "TRANSFER",
      credentials: {
        username,
        password,
      },
      period: {
        month,
        year,
      },
    });

    if (!response || !response.ok) {
      throw new Error(response?.error || "Falha ao transferir dados.");
    }

    passwordInput.value = "";
    setStatus(
      `Dados em memoria: ${response.count || 0}. Grade lida: ${response.tableCount || 0}. Novos registros: ${response.newCount || 0}.`,
      "success"
    );
  } catch (error) {
    setStatus(error.message || "Erro inesperado.", "error");
  } finally {
    transferBtn.disabled = false;
  }
}

populatePeriodSelectors();
restoreUsername();
restorePeriod();
transferBtn.addEventListener("click", transfer);