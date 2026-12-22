import { componentSource } from "./component-source";

/** A guide as plain Markdown, for copying, for AI tools and for the npm package. Demos become their code. */
export const guideMarkdown = (source: string): string =>
  source
    .replaceAll("\r\n", "\n")
    .replace(/^```html demo$/gm, "```html")
    .replace(/^\{\{source-([\w-]+)\}\}$/gm, (_, name) => `The classes behind it\n\n\`\`\`css\n${componentSource(name)}\n\`\`\``)
    .replace(/^\{\{[\w-]+\}\}\n\n/gm, "");
