(() => {
  const THEME_KEY = "invoker_web_theme";
  const USERS_KEY = "invoker_web_users";
  const SESSION_KEY = "invoker_web_session";

  const navButtons = document.querySelectorAll(".nav-link");
  const sections = {
    about: document.getElementById("tab-about"),
    security: document.getElementById("tab-security"),
    play: document.getElementById("tab-play"),
    account: document.getElementById("tab-account"),
  };

  const themeToggle = document.getElementById("themeToggle");
  const headerAuthBtn = document.getElementById("headerAuthBtn");
  const headerUserBtn = document.getElementById("headerUserBtn");
  const headerUserAvatar = document.getElementById("headerUserAvatar");
  const headerUserName = document.getElementById("headerUserName");

  const authModal = document.getElementById("authModal");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const modalTabs = document.getElementById("modalTabs");
  const modalSubtitle = document.getElementById("modalSubtitle");
  const modalAuthForm = document.getElementById("modalAuthForm");
  const modalUsername = document.getElementById("modalUsername");
  const modalPassword = document.getElementById("modalPassword");
  const modalMsg = document.getElementById("modalMsg");
  const modalSubmitBtn = document.getElementById("modalSubmitBtn");

  const accountGuest = document.getElementById("accountGuest");
  const accountDashboard = document.getElementById("accountDashboard");
  const accountRegisterBtn = document.getElementById("accountRegisterBtn");
  const accountLoginBtn = document.getElementById("accountLoginBtn");
  const accountLogoutBtn = document.getElementById("accountLogoutBtn");
  const profileAvatar = document.getElementById("profileAvatar");
  const profileUsername = document.getElementById("profileUsername");
  const profilePid = document.getElementById("profilePid");
  const profileSince = document.getElementById("profileSince");
  const wmPreviewUser = document.getElementById("wmPreviewUser");
  const changePasswordForm = document.getElementById("changePasswordForm");
  const oldPasswordInput = document.getElementById("oldPasswordInput");
  const newPasswordInput = document.getElementById("newPasswordInput");
  const pwdChangeMsg = document.getElementById("pwdChangeMsg");

  const previewModules = document.getElementById("previewModules");
  const previewCountText = document.getElementById("previewCountText");
  const downloadLoaderBtn = document.getElementById("downloadLoaderBtn");
  const downloadButtons = document.querySelectorAll("[data-download-loader]");
  const downloadFeedback = document.getElementById("downloadFeedback");

  let modalMode = "register";
  let pendingDownloadAfterAuth = false;
  let customModalSubtitle = null;
  let feedbackTimer = null;

  // --- Theme ---
  function applyTheme(theme) {
    const clean = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", clean);
    localStorage.setItem(THEME_KEY, clean);
  }

  applyTheme(localStorage.getItem(THEME_KEY) || "dark");
  themeToggle.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  // --- Tab Navigation ---
  function switchTab(tabName) {
    const key = sections[tabName] ? tabName : "about";
    navButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === key));
    Object.entries(sections).forEach(([k, el]) => el.classList.toggle("active", k === key));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  navButtons.forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
  document.querySelectorAll("[data-goto]").forEach((el) => {
    el.addEventListener("click", () => switchTab(el.dataset.goto));
  });
  document.querySelector(".brand-link").addEventListener("click", (e) => {
    e.preventDefault();
    switchTab("about");
  });

  // --- Interactive ClickGUI Preview on Hero ---
  if (previewModules) {
    previewModules.addEventListener("click", (e) => {
      const row = e.target.closest("[data-preview-mod]");
      if (!row) return;
      row.classList.toggle("on");
      const count = previewModules.querySelectorAll("[data-preview-mod].on").length;
      previewCountText.textContent = "Активно модулей: " + count;
    });
  }

  // --- Gated Launcher Download (requires login/registration) ---
  const RELEASE_DOWNLOAD_URL =
    "https://github.com/invokerclient/invokerclient.github.io/releases/download/v1.0.0/InvokerLoader.exe";

  function getLoaderDownloadUrl() {
    const proto = window.location.protocol;
    const host = window.location.hostname;
    if (proto === "file:" || host === "127.0.0.1" || host === "localhost") {
      return "downloads/InvokerLoader.exe";
    }
    return RELEASE_DOWNLOAD_URL;
  }

  function triggerLoaderDownload(customMsg) {
    if (!getSession()) return false;
    const link = document.createElement("a");
    link.href = getLoaderDownloadUrl();
    link.download = "InvokerLoader.exe";
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();

    if (downloadFeedback) {
      clearTimeout(feedbackTimer);
      downloadFeedback.classList.remove("locked");
      downloadFeedback.classList.add("ok");
      downloadFeedback.textContent = customMsg || "Загрузка InvokerLoader.exe началась...";
      feedbackTimer = setTimeout(() => {
        if (getSession()) {
          downloadFeedback.classList.remove("ok");
          downloadFeedback.textContent = "InvokerLoader.exe • Автономная сборка • Бесплатно";
        }
      }, 4000);
    }
    return true;
  }

  downloadButtons.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (!getSession()) {
        pendingDownloadAfterAuth = true;
        openAuthModal("register", "Войдите или зарегистрируйтесь, чтобы скачать лаунчер");
        return;
      }
      triggerLoaderDownload();
    });
  });

  // --- Account Storage (client-side salted SHA-256 + sequential PID) ---
  function loadUsers() {
    try {
      const list = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
      if (!Array.isArray(list)) return [];
      let migrated = false;
      let maxPid = list.reduce((acc, u) => (typeof u.pid === "number" && u.pid > acc ? u.pid : acc), 0);
      list.forEach((u) => {
        if (typeof u.pid !== "number" || u.pid < 1) {
          maxPid += 1;
          u.pid = maxPid;
          migrated = true;
        }
      });
      if (migrated) saveUsers(list);
      return list;
    } catch {
      return [];
    }
  }

  function nextPid(users) {
    return users.reduce((acc, u) => (typeof u.pid === "number" && u.pid > acc ? u.pid : acc), 0) + 1;
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  }

  function setSession(userObj) {
    if (userObj) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(userObj));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
    syncAccountUi();
  }

  async function hashPassword(password, salt) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(`${salt}:${password}:invoker`);
      const digest = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    return btoa(`${salt}:${password}`);
  }

  function syncAccountUi() {
    const session = getSession();
    const isLoggedIn = Boolean(session && session.username);
    if (isLoggedIn) {
      const name = session.username;
      const users = loadUsers();
      const matched = users.find((u) => u.username.toLowerCase() === name.toLowerCase());
      const pid = matched && matched.pid ? matched.pid : session.pid || 1;
      const initial = name.charAt(0).toUpperCase() || "I";
      headerAuthBtn.classList.add("hidden");
      headerUserBtn.classList.remove("hidden");
      headerUserAvatar.textContent = initial;
      headerUserName.textContent = name;

      accountGuest.classList.add("hidden");
      accountDashboard.classList.remove("hidden");
      profileAvatar.textContent = initial;
      profileUsername.textContent = name;
      if (profilePid) profilePid.textContent = `PID #${pid}`;
      wmPreviewUser.textContent = name;
      profileSince.textContent = `Аккаунт активен (${session.createdAt || "сегодня"}) • Minecraft 1.21.11`;
    } else {
      headerAuthBtn.classList.remove("hidden");
      headerUserBtn.classList.add("hidden");
      accountGuest.classList.remove("hidden");
      accountDashboard.classList.add("hidden");
    }

    if (downloadLoaderBtn) {
      downloadLoaderBtn.classList.toggle("is-locked", !isLoggedIn);
      downloadLoaderBtn.setAttribute(
        "title",
        isLoggedIn ? "Скачать InvokerLoader.exe" : "Требуется вход или регистрация"
      );
    }
    if (downloadFeedback) {
      clearTimeout(feedbackTimer);
      downloadFeedback.classList.remove("ok");
      downloadFeedback.classList.toggle("locked", !isLoggedIn);
      downloadFeedback.textContent = isLoggedIn
        ? "InvokerLoader.exe • Автономная сборка • Бесплатно"
        : "Для скачивания войдите или зарегистрируйтесь";
    }
  }

  // --- Auth Modal ---
  function setModalMode(mode) {
    modalMode = mode === "login" ? "login" : "register";
    modalTabs.dataset.mode = modalMode;
    modalTabs.querySelectorAll(".modal-tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === modalMode);
    });
    modalSubtitle.textContent =
      customModalSubtitle ||
      (modalMode === "register"
        ? "Создайте новый аккаунт Invoker Client"
        : "Войдите в существующий аккаунт");
    modalSubmitBtn.textContent = modalMode === "register" ? "Создать аккаунт" : "Войти";
    modalMsg.textContent = "";
    modalMsg.classList.remove("ok");
  }

  function openAuthModal(mode, subtitleOverride) {
    customModalSubtitle = subtitleOverride || null;
    setModalMode(mode);
    authModal.classList.add("open");
    authModal.setAttribute("aria-hidden", "false");
    setTimeout(() => modalUsername.focus(), 60);
  }

  function closeAuthModal() {
    authModal.classList.remove("open");
    authModal.setAttribute("aria-hidden", "true");
    modalPassword.value = "";
    modalMsg.textContent = "";
    customModalSubtitle = null;
    pendingDownloadAfterAuth = false;
  }

  headerAuthBtn.addEventListener("click", () => openAuthModal("register"));
  headerUserBtn.addEventListener("click", () => switchTab("account"));
  accountRegisterBtn.addEventListener("click", () => openAuthModal("register"));
  accountLoginBtn.addEventListener("click", () => openAuthModal("login"));
  modalCloseBtn.addEventListener("click", closeAuthModal);

  authModal.addEventListener("click", (e) => {
    if (e.target === authModal) closeAuthModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && authModal.classList.contains("open")) {
      closeAuthModal();
    }
  });

  modalTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".modal-tab-btn");
    if (btn) setModalMode(btn.dataset.mode);
  });

  modalAuthForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = modalUsername.value.trim();
    const password = modalPassword.value;

    if (username.length < 3 || !/^[A-Za-z0-9_.-]+$/.test(username)) {
      modalMsg.textContent = "Никнейм: от 3 символов (латиница, цифры, _ . -)";
      return;
    }
    if (password.length < 4) {
      modalMsg.textContent = "Пароль должен быть не короче 4 символов";
      return;
    }

    const users = loadUsers();
    const existing = users.find((u) => u.username.toLowerCase() === username.toLowerCase());

    if (modalMode === "register") {
      if (existing) {
        modalMsg.textContent = "Этот никнейм уже занят — попробуйте войти";
        return;
      }
      const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
      const hash = await hashPassword(password, salt);
      const createdAt = new Date().toLocaleDateString("ru-RU");
      const pid = nextPid(users);
      const record = { pid, username, salt, hash, createdAt };
      users.push(record);
      saveUsers(users);
      const shouldDownload = pendingDownloadAfterAuth;
      setSession({ pid, username, createdAt });
      closeAuthModal();
      if (shouldDownload) {
        switchTab("play");
        triggerLoaderDownload("Аккаунт создан — загрузка InvokerLoader.exe началась...");
      } else {
        switchTab("account");
      }
    } else {
      if (!existing) {
        modalMsg.textContent = "Аккаунт не найден — зарегистрируйтесь";
        return;
      }
      const hash = await hashPassword(password, existing.salt);
      if (hash !== existing.hash) {
        modalMsg.textContent = "Неверный пароль";
        return;
      }
      const shouldDownload = pendingDownloadAfterAuth;
      setSession({ pid: existing.pid, username: existing.username, createdAt: existing.createdAt });
      closeAuthModal();
      if (shouldDownload) {
        switchTab("play");
        triggerLoaderDownload("Вход выполнен — загрузка InvokerLoader.exe началась...");
      } else {
        switchTab("account");
      }
    }
  });

  accountLogoutBtn.addEventListener("click", () => {
    setSession(null);
  });

  changePasswordForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const session = getSession();
    if (!session) return;
    const oldPwd = oldPasswordInput.value;
    const nextPwd = newPasswordInput.value;

    if (!oldPwd) {
      pwdChangeMsg.classList.remove("ok");
      pwdChangeMsg.textContent = "Введите старый пароль";
      return;
    }
    if (nextPwd.length < 4) {
      pwdChangeMsg.classList.remove("ok");
      pwdChangeMsg.textContent = "Новый пароль должен быть не короче 4 символов";
      return;
    }

    const users = loadUsers();
    const record = users.find((u) => u.username.toLowerCase() === session.username.toLowerCase());
    if (!record) {
      pwdChangeMsg.classList.remove("ok");
      pwdChangeMsg.textContent = "Аккаунт не найден";
      return;
    }

    const oldHash = await hashPassword(oldPwd, record.salt);
    if (oldHash !== record.hash) {
      pwdChangeMsg.classList.remove("ok");
      pwdChangeMsg.textContent = "Неверный старый пароль";
      return;
    }

    if (nextPwd === oldPwd) {
      pwdChangeMsg.classList.remove("ok");
      pwdChangeMsg.textContent = "Новый пароль должен отличаться от старого";
      return;
    }

    const nextSalt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    record.salt = nextSalt;
    record.hash = await hashPassword(nextPwd, nextSalt);
    saveUsers(users);

    oldPasswordInput.value = "";
    newPasswordInput.value = "";
    pwdChangeMsg.classList.add("ok");
    pwdChangeMsg.textContent = "Пароль успешно обновлён";
    setTimeout(() => {
      pwdChangeMsg.textContent = "";
    }, 3500);
  });

  syncAccountUi();
})();
