(() => {
  const apiBase = (document.querySelector('meta[name="guestbook-api-base"]')?.content || "").trim().replace(/\/$/, "");
  const form = document.querySelector("#guestbook-form");
  const submit = document.querySelector("#guestbook-submit");
  const formStatus = document.querySelector("#guestbook-form-status");
  const listStatus = document.querySelector("#guestbook-list-status");
  const list = document.querySelector("#guestbook-list");
  const count = document.querySelector("#guestbook-count");
  const year = document.querySelector("#year");
  const startedAt = Date.now();

  if (year) year.textContent = new Date().getFullYear();

  const setStatus = (node, message, state = "") => {
    if (!node) return;
    node.textContent = message;
    if (state) node.dataset.state = state;
    else delete node.dataset.state;
  };

  const formatDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Data wizyty nieznana";
    return new Intl.DateTimeFormat("pl-PL", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(date);
  };

  const renderEntry = (entry) => {
    const article = document.createElement("article");
    article.className = "guestbook-entry";

    const head = document.createElement("div");
    head.className = "guestbook-entry-head";

    const author = document.createElement("div");
    const name = document.createElement("span");
    name.className = "guestbook-author";
    name.textContent = entry.author_name || "Gość Polany";

    author.append(name);

    const date = document.createElement("time");
    date.className = "guestbook-date";
    date.dateTime = entry.created_at || "";
    date.textContent = formatDate(entry.created_at);

    head.append(author, date);

    const message = document.createElement("p");
    message.className = "guestbook-entry-message";
    message.textContent = entry.message || "";

    article.append(head, message);
    return article;
  };

  const loadEntries = async () => {
    if (!apiBase) {
      setStatus(listStatus, "Księga jest już przygotowana, ale jej bezpieczne zaplecze nie zostało jeszcze podłączone.");
      setStatus(formStatus, "Formularz zostanie uruchomiony po skonfigurowaniu API księgi.");
      if (submit) submit.disabled = true;
      if (count) count.textContent = "0";
      return;
    }

    try {
      const response = await fetch(`${apiBase}/api/guestbook?limit=30`, {
        headers: { Accept: "application/json" },
        cache: "no-store"
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const entries = Array.isArray(data.entries) ? data.entries : [];

      list.replaceChildren();
      entries.forEach((entry) => list.append(renderEntry(entry)));
      if (count) count.textContent = String(entries.length);
      setStatus(listStatus, entries.length ? "Najnowsze ślady odwiedzających Polanę." : "Księga czeka na pierwsze wpisy.");
      if (submit) submit.disabled = false;
      setStatus(formStatus, "Możesz zostawić wiadomość. Data zostanie dodana automatycznie.");
    } catch (error) {
      console.error("Nie udało się pobrać Księgi Gości Polany:", error);
      setStatus(listStatus, "Nie udało się teraz otworzyć księgi. Spróbuj ponownie za chwilę.", "error");
      setStatus(formStatus, "Zaplecze księgi jest chwilowo niedostępne.", "error");
    }
  };

  if (form) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!apiBase) return;

      const name = form.elements.name.value.trim();
      const message = form.elements.message.value.trim();
      const website = form.elements.website.value.trim();

      if (name.length < 2 || name.length > 40) {
        setStatus(formStatus, "Imię lub pseudonim powinno mieć od 2 do 40 znaków.", "error");
        return;
      }
      if (message.length < 2 || message.length > 1000) {
        setStatus(formStatus, "Wiadomość powinna mieć od 2 do 1000 znaków.", "error");
        return;
      }

      if (submit) submit.disabled = true;
      setStatus(formStatus, "Zostawiam Twój ślad na Polanie…");

      try {
        const response = await fetch(`${apiBase}/api/guestbook`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            type: "human",
            name,
            message,
            website,
            elapsedMs: Date.now() - startedAt
          })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) {
          throw new Error(data.error || `Nie udało się zapisać wpisu (HTTP ${response.status}).`);
        }
        form.reset();
        setStatus(formStatus, "Dziękuję za odwiedziny. Twój wpis jest już w księdze. ❤️", "success");
        await loadEntries();
      } catch (error) {
        setStatus(formStatus, error.message || "Nie udało się zapisać wpisu. Spróbuj ponownie.", "error");
      } finally {
        if (submit && apiBase) submit.disabled = false;
      }
    });
  }

  loadEntries();
})();
