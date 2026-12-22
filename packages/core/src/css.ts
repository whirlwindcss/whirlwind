/**
 * The smallest CSS tree that can describe what utilities produce, and a
 * printer whose output matches Tailwind's formatting line for line.
 */

export type Decl = { kind: "decl"; property: string; value: string; important?: boolean };
export type Rule = { kind: "rule"; selector: string; nodes: Node[] };
export type AtRule = { kind: "at"; name: string; params: string; nodes: Node[] };
export type Raw = { kind: "raw"; css: string };
export type Node = Decl | Rule | AtRule | Raw;

export const decl = (property: string, value: string): Decl => ({ kind: "decl", property, value });
export const rule = (selector: string, nodes: Node[]): Rule => ({ kind: "rule", selector, nodes });
export const atRule = (name: string, params: string, nodes: Node[]): AtRule => ({ kind: "at", name, params, nodes });

/** CSS.escape, as specified, so class names with : / [ ] . survive as selectors. */
export function escapeClass(value: string): string {
  let out = "";
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    const code = value.charCodeAt(index);
    if (code === 0) out += "\uFFFD";
    else if ((code >= 0x1 && code <= 0x1f) || code === 0x7f) out += `\\${code.toString(16)} `;
    else if (index === 0 && code >= 0x30 && code <= 0x39) out += `\\${code.toString(16)} `;
    else if (index === 1 && code >= 0x30 && code <= 0x39 && value[0] === "-") out += `\\${code.toString(16)} `;
    else if (index === 0 && char === "-" && value.length === 1) out += `\\${char}`;
    else if (code >= 0x80 || char === "-" || char === "_" || /[a-zA-Z0-9]/.test(char)) out += char;
    else out += `\\${char}`;
  }
  return out;
}

export function print(nodes: Node[], depth = 0): string {
  const pad = "  ".repeat(depth);
  let out = "";
  for (const node of nodes) {
    switch (node.kind) {
      case "decl":
        out += `${pad}${node.property}: ${node.value}${node.important ? " !important" : ""};\n`;
        break;
      case "rule":
        out += `${pad}${node.selector} {\n${print(node.nodes, depth + 1)}${pad}}\n`;
        break;
      case "at":
        out += node.nodes.length
          ? `${pad}@${node.name}${node.params ? ` ${node.params}` : ""} {\n${print(node.nodes, depth + 1)}${pad}}\n`
          : `${pad}@${node.name}${node.params ? ` ${node.params}` : ""};\n`;
        break;
      case "raw":
        out += node.css
          .split("\n")
          .map((line) => (line ? pad + line : line))
          .join("\n")
          .concat(node.css.endsWith("\n") ? "" : "\n");
        break;
    }
  }
  return out;
}

/** Every `var(--name)` a value refers to. */
export function referencedVars(value: string): string[] {
  return [...value.matchAll(/var\(\s*(--[\w\\.-]+)/g)].map((match) => match[1]);
}
