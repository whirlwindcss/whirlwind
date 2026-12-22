/** Applies the theme picked in the menu and remembers it. An empty value follows the device. */
export function startThemeMenu(): void {
  const root = document.documentElement;
  const options = [...document.querySelectorAll<HTMLInputElement>('input[name="theme"]')];
  for (const option of options) {
    option.checked = option.value === (root.dataset.theme ?? "");
    option.addEventListener("change", () => {
      if (option.value) root.dataset.theme = option.value;
      else delete root.dataset.theme;
      try {
        if (option.value) localStorage.setItem("theme", option.value);
        else localStorage.removeItem("theme");
      } catch {
        // Storage can be blocked. The choice then lasts until the next page.
      }
    });
  }
  document.getElementById("themes")?.addEventListener("toggle", (event) => {
    if ((event as ToggleEvent).newState === "open") options.find((option) => option.checked)?.scrollIntoView({ block: "nearest" });
  });
}
