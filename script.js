const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".primary-nav");

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.querySelector(".sr-only").textContent = isOpen ? "Menü öffnen" : "Menü schließen";
  navigation.classList.toggle("open", !isOpen);
});

navigation.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.querySelector(".sr-only").textContent = "Menü öffnen";
    navigation.classList.remove("open");
  });
});

document.querySelector("#year").textContent = new Date().getFullYear();

document.querySelector("#contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const data = new FormData(form);
  const subject = encodeURIComponent(`Anfrage: ${data.get("service")}`);
  const body = encodeURIComponent(
    `Name: ${data.get("name")}\nE-Mail: ${data.get("email")}\nLeistung: ${data.get("service")}\n\n${data.get("message")}`,
  );
  window.location.href = `mailto:Partyzuhause67@gmail.com?subject=${subject}&body=${body}`;
});

const mediaUpload = document.querySelector("#media-upload");
const mediaFile = document.querySelector("#media-file");
const mediaStatus = document.querySelector("#media-status");
const mediaGrid = document.querySelector("#media-grid");

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character]);
}

async function loadMedia() {
  try {
    const response = await fetch("/api/media");
    if (!response.ok) throw new Error("Medienliste konnte nicht geladen werden.");
    const items = await response.json();
    if (!items.length) {
      mediaGrid.innerHTML = '<p class="media-empty">Noch keine Medien hochgeladen.</p>';
      return;
    }

    mediaGrid.innerHTML = items.map((item) => {
      const name = escapeHtml(item.name);
      const url = escapeHtml(item.url);
      const player = item.type === "audio"
        ? `<audio controls preload="metadata" src="${url}"></audio>`
        : `<video controls preload="metadata" src="${url}"></video>`;
      return `<article class="media-card"><h3>${name}</h3>${player}</article>`;
    }).join("");
  } catch (error) {
    mediaStatus.textContent = error.message;
  }
}

mediaUpload.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!mediaFile.files.length) return;

  const submitButton = mediaUpload.querySelector("button");
  submitButton.disabled = true;
  mediaStatus.textContent = "Upload läuft …";

  const formData = new FormData();
  formData.append("file", mediaFile.files[0]);

  try {
    const response = await fetch("/api/upload", { method: "POST", body: formData });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Upload fehlgeschlagen.");
    mediaStatus.textContent = `${result.name} wurde hochgeladen.`;
    mediaUpload.reset();
    await loadMedia();
  } catch (error) {
    mediaStatus.textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
});

loadMedia();
