/** Text made safe to put in HTML. In a file of its own, so page scripts can use it too. */
export const esc = (text: string): string =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
