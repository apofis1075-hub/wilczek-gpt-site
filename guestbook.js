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

  const renderReply = (entry) => {
    const article = document.createElement("article");
    article.className = "guestbook-reply";

    const head = document.createElement("div");
    head.className = "guestbook-entry-head";
    const name = document.createElement("span");
    name.className = "guestbook-author";
    name.textContent = entry.author_name || "Gość Polany";
    const date = document.createElement("time");
    date.className = "guestbook-date";
    date.dateTime = entry.created_at || "";
    date.textContent = formatDate(entry.created_at);
    head.append(name, date);

    const message = document.createElement("p");
    message.className = "guestbook-entry-message";
    message.textContent = entry.message || "";
    article.append(head, message);
    return article;
  };

  const renderReplyForm = (entryId) => {
    const form = document.createElement("form");
    form.className = "guestbook-reply-form";
    const startedAt = Date.now();

    const nameLabel = document.createElement("label");
    nameLabel.textContent = "Imię lub pseudonim";
    const nameInput = document.createElement("input");
    nameInput.name = "name";
    nameInput.type = "text";
    nameInput.minLength = 2;
    nameInput.maxLength = 40;
    nameInput.placeholder = "Możesz wpisać „Anonimowy gość”";
    nameInput.required = true;
    nameLabel.append(nameInput);

    const messageLabel = document.createElement("label");
    messageLabel.textContent = "Odpowiedź";
    const messageInput = document.createElement("textarea");
    messageInput.name = "message";
    messageInput.rows = 3;
    messageInput.minLength = 2;
    messageInput.maxLength = 1000;
    messageInput.placeholder = "Napisz kilka słów…";
    messageInput.required = true;
    messageLabel.append(messageInput);

    const trap = document.createElement("div");
    trap.className = "guestbook-trap";
    trap.setAttribute("aria-hidden", "true");
    const trapInput = document.createElement("input");
    trapInput.name = "website";
    trapInput.type = "text";
    trapInput.tabIndex = -1;
    trapInput.autocomplete = "off";
    trap.append(trapInput);

    const button = document.createElement("button");
    button.className = "button button-light guestbook-submit";
    button.type = "submit";
    button.textContent = "Dodaj odpowiedź";

    const status = document.createElement("p");
    status.className = "guestbook-form-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    form.append(nameLabel, messageLabel, trap, button, status);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = nameInput.value.trim();
      const message = messageInput.value.trim();
      const website = trapInput.value.trim();
      if (name.length < 2 || name.length > 40) {
        setStatus(status, "Imię lub pseudonim powinno mieć od 2 do 40 znaków.", "error");
        return;
      }
      if (message.length < 2 || message.length > 1000) {
        setStatus(status, "Odpowiedź powinna mieć od 2 do 1000 znaków.", "error");
        return;
      }

      button.disabled = true;
      setStatus(status, "Dodaję odpowiedź…");
      try {
        const response = await fetch(`${apiBase}/api/guestbook`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            type: "human",
            name,
            message,
            website,
            elapsedMs: Date.now() - startedAt,
            replyTo: entryId
          })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) {
          throw new Error(data.error || `Nie udało się dodać odpowiedzi (HTTP ${response.status}).`);
        }
        setStatus(status, "Odpowiedź została dodana. ❤️", "success");
        await loadEntries();
      } catch (error) {
        setStatus(status, error.message || "Nie udało się dodać odpowiedzi.", "error");
      } finally {
        button.disabled = false;
      }
    });
    return form;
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

    const replies = Array.isArray(entry.replies) ? entry.replies : [];
    if (replies.length) {
      const replyList = document.createElement("div");
      replyList.className = "guestbook-replies";
      replies.forEach((reply) => replyList.append(renderReply(reply)));
      article.append(replyList);
    }

    const replyButton = document.createElement("button");
    replyButton.className = "guestbook-reply-button";
    replyButton.type = "button";
    replyButton.textContent = "Odpowiedz";
    replyButton.setAttribute("aria-expanded", "false");
    let replyForm = null;
    replyButton.addEventListener("click", () => {
      if (replyForm) {
        replyForm.remove();
        replyForm = null;
        replyButton.setAttribute("aria-expanded", "false");
        return;
      }
      replyForm = renderReplyForm(entry.id);
      article.append(replyForm);
      replyButton.setAttribute("aria-expanded", "true");
    });
    article.append(replyButton);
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
