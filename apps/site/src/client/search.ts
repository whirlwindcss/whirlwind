type Entry = { t: string; u: string; k: string };

const MAX_RESULTS = 12;

/** Exact match first, then prefix, then substring; guides before classes when they tie. */
export function rank(entries: Entry[], query: string): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const score = (entry: Entry): number => {
    const title = entry.t.toLowerCase();
    if (!words.every((word) => title.includes(word))) return -1;
    const first = words.join(" ");
    const base = title === first ? 3 : title.startsWith(first) ? 2 : 1;
    return base * 1000 + (entry.k === "Class" ? 0 : 500) - title.length;
  };
  return entries
    .map((entry) => ({ entry, score: score(entry) }))
    .filter((result) => result.score >= 0)
    .sort((a, z) => z.score - a.score)
    .slice(0, MAX_RESULTS)
    .map((result) => result.entry);
}

export function startSearch(): void {
  const dialog = document.querySelector<HTMLDialogElement>("[data-search]");
  const input = dialog?.querySelector("input");
  const list = dialog?.querySelector("ul");
  const status = dialog?.querySelector<HTMLElement>("[data-status]");
  const template = dialog?.querySelector("template");
  if (!dialog || !input || !list || !status || !template) return;
  let index: Entry[] | null = null;

  function render(): void {
    const query = input!.value.trim();
    const results = index ? rank(index, query) : [];
    list!.replaceChildren(
      ...results.map((entry) => {
        const item = template!.content.cloneNode(true) as DocumentFragment;
        const link = item.querySelector("a")!;
        link.href = entry.u;
        link.children[0].textContent = entry.t;
        link.children[1].textContent = entry.k;
        return item;
      }),
    );
    if (index)
      status!.textContent = !query
        ? "Type a class or a topic"
        : results.length
          ? `${results.length === MAX_RESULTS ? "First " : ""}${results.length} ${results.length === 1 ? "result" : "results"}`
          : `Nothing matches “${query}”`;
  }

  /** From the keyboard it opens with no animation. Whoever knows the shortcut is not waiting for it to arrive. */
  async function open(instant: boolean): Promise<void> {
    if (dialog!.open) return;
    dialog!.toggleAttribute("data-instant", instant);
    dialog!.showModal();
    input!.select();
    if (index) return;
    status!.textContent = "Loading";
    try {
      const response = await fetch("/search.json");
      if (!response.ok) throw new Error(`search.json: ${response.status}`);
      index = (await response.json()) as Entry[];
      render();
    } catch {
      status!.textContent = "Search could not load. Check your connection and reopen it.";
    }
  }

  for (const button of document.querySelectorAll("[data-search-open]")) button.addEventListener("click", () => open(false));
  input.addEventListener("input", render);
  dialog.addEventListener("click", (event) => {
    // A result on this page only changes the hash, so the dialog has to get out of the way itself.
    if (event.target === dialog || (event.target as HTMLElement).closest("a")) dialog.close();
  });
  document.addEventListener("keydown", (event) => {
    const typing = (event.target as HTMLElement).closest("input, textarea, [contenteditable]");
    if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
      event.preventDefault();
      open(true);
    }
  });
  dialog.addEventListener("keydown", (event) => {
    const links = [...list.querySelectorAll("a")];
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      links[Math.min(at + 1, links.length - 1)]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (at <= 0) input.focus();
      else links[at - 1].focus();
    } else if (event.key === "Enter" && document.activeElement === input && links[0]) {
      event.preventDefault();
      links[0].click();
    }
  });
}
