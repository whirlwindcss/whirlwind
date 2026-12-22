# AI tools

Help your coding assistant write Whirlwind that works. It is free, runs on your computer and needs no account.

AI tools learned Tailwind from millions of projects and have barely seen Whirlwind, so they guess at the names. Two commands fix most of that.

## Teach it

```sh
npx @whirlwindcss/core agents
```

This adds a short guide to `AGENTS.md`, which most coding tools read by themselves. It covers the class names, the theme colors and the rules for good motion, and lists the docs that came with the package. Anything else in the file stays as it is.

Run it again after you update Whirlwind.

Claude Code reads `CLAUDE.md`. If you have one, add this line to it.

```
@AGENTS.md
```

## Check its work

```sh
npx @whirlwindcss/core check
```

This finds classes that do nothing and says what to use instead. It also points out text that is hard to read and motion that is too slow. The guide tells your assistant to run it after every change. Read more about [check](/docs/cli/#check-your-classes).

## MCP server

If your tool supports MCP, it can search the docs, check code and see the CSS a class makes. Install Whirlwind in your project first.

In Claude Code, run this.

```sh
claude mcp add whirlwind -- npx @whirlwindcss/core mcp
```

In other tools, add this to their MCP settings.

```json
{
  "mcpServers": {
    "whirlwind": {
      "command": "npx",
      "args": ["@whirlwindcss/core", "mcp"]
    }
  }
}
```

| Tool          | What it does                               |
| ------------- | ------------------------------------------ |
| `search_docs` | Finds the part of the docs that fits a task |
| `read_doc`    | Reads one page                             |
| `check_code`  | Checks a piece of code before it is saved  |
| `show_css`    | Shows the CSS that classes make            |

If your assistant can run commands, `agents` and `check` already cover most of this.

## Skill

The guide is also a skill, for tools that use those.

```sh
npx skills add whirlwindcss/whirlwind
```

## For chat assistants

Paste one of these links into a chat that can read web pages.

- `https://whirlwindcss.com/llms.txt` lists every page
- `https://whirlwindcss.com/llms-full.txt` has all of the guides in one file
