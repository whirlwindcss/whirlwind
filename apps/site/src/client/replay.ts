/** Replaces an element with a copy, which makes the browser run its entrance again. */
export function replay(element: HTMLElement): void {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.hidden = false;
  element.replaceWith(copy);
}
