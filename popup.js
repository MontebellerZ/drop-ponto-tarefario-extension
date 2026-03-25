const USERNAME_STORAGE_KEY = "savedUsername";
const PERIOD_STORAGE_KEY = "selectedCompetency";
const SAVED_PASSWORD_STORAGE_KEY = "savedPassword";
const REMEMBER_PASSWORD_STORAGE_KEY = "rememberPassword";
const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const transferBtn = document.getElementById("transferBtn");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const competencySelect = document.getElementById("competency");
const rememberPasswordCheckbox = document.getElementById("rememberPassword");
const statusEl = document.getElementById("status");

function setStatus(message, type = "") {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`.trim();
}

async function restoreUsername() {
  const stored = await chrome.storage.local.get(USERNAME_STORAGE_KEY);
  usernameInput.value = stored[USERNAME_STORAGE_KEY] || "";
}

function formatCompetencyValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function buildCompetencyOptions() {
  const now = new Date();
  const options = [];

  for (let offset = 0; offset < 12; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const monthIndex = date.getMonth();
    const year = date.getFullYear();

    options.push({
      value: formatCompetencyValue(date),
      label: `${MONTH_NAMES[monthIndex]} de ${year}`,
    });
  }

  return options;
}

function populatePeriodSelectors() {
  const options = buildCompetencyOptions();

  competencySelect.replaceChildren(
    ...options.map(({ value, label }) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      return option;
    })
  );
}

async function restorePeriod() {
  const stored = await chrome.storage.local.get(PERIOD_STORAGE_KEY);
  const options = buildCompetencyOptions();
  const defaultValue = options[0]?.value || "";
  const selectedValue = stored[PERIOD_STORAGE_KEY] || defaultValue;

  competencySelect.value = options.some((option) => option.value === selectedValue) ? selectedValue : defaultValue;
}

async function restorePasswordSettings() {
  const stored = await chrome.storage.local.get([REMEMBER_PASSWORD_STORAGE_KEY, SAVED_PASSWORD_STORAGE_KEY]);
  const rememberPassword = Boolean(stored[REMEMBER_PASSWORD_STORAGE_KEY]);

  rememberPasswordCheckbox.checked = rememberPassword;
  passwordInput.value = rememberPassword ? stored[SAVED_PASSWORD_STORAGE_KEY] || "" : "";
}

async function persistPasswordSettings(password) {
  if (rememberPasswordCheckbox.checked) {
    await chrome.storage.local.set({
      [REMEMBER_PASSWORD_STORAGE_KEY]: true,
      [SAVED_PASSWORD_STORAGE_KEY]: password,
    });
    return;
  }

  await chrome.storage.local.set({
    [REMEMBER_PASSWORD_STORAGE_KEY]: false,
  });

  await chrome.storage.local.remove(SAVED_PASSWORD_STORAGE_KEY);
}

function parsePeriodFromCompetency(value) {
  const [year, month] = String(value || "").split("-");
  return { year, month };
}

async function transfer() {
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  const competency = competencySelect.value;
  const { month, year } = parsePeriodFromCompetency(competency);

  if (!username) {
    setStatus("Informe a matrícula para continuar.", "error");
    usernameInput.focus();
    return;
  }

  if (!password) {
    setStatus("Informe a senha do site do ponto para continuar.", "error");
    passwordInput.focus();
    return;
  }

  if (!month || !year) {
    setStatus("Selecione a competência para continuar.", "error");
    competencySelect.focus();
    return;
  }

  transferBtn.disabled = true;
  setStatus("Processando dados e atualizando o sistema de ponto...");

  try {
    await chrome.storage.local.set({ [USERNAME_STORAGE_KEY]: username });
    await chrome.storage.local.set({ [PERIOD_STORAGE_KEY]: competency });
    await persistPasswordSettings(password);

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

    if (!rememberPasswordCheckbox.checked) {
      passwordInput.value = "";
    }

    setStatus(
      `Dados processados: ${response.count || 0}. Grade lida: ${response.tableCount || 0}. Novos: ${response.newCount || 0}. Salvos: ${response.savedCount || 0}. Falhas: ${response.failedCount || 0}.`,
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
restorePasswordSettings();
transferBtn.addEventListener("click", transfer);