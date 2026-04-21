# Method Lens

A smart method inspector for PHP, JavaScript, and TypeScript. Hover over any function or method to instantly see its doc comment, an AI-generated summary, and all usages across your workspace — right in the sidebar.

## Features

### Hover Inspection
Hover over any function or method name to get a lightweight popup showing:
- The first line of its JSDoc/PHPDoc comment (if present)
- Usage count across the workspace
- A hint to open the Method Lens panel for full details

### Method Lens Sidebar
A dedicated activity bar panel that updates as you hover, showing:
- The method name
- Full doc comment (JSDoc or PHPDoc)
- AI-generated summary (powered by the Anthropic API) when no doc comment exists
- A list of all usages across your workspace, with clickable links that jump to the exact file and line

### AI Summaries
When a method has no doc comment, Method Lens calls the Anthropic API to generate a plain-English summary of what the method does. A loading state is shown in the sidebar while the summary is being generated.

### Usage Finder
Scans all `.js`, `.jsx`, `.ts`, `.tsx`, and `.php` files in your workspace (excluding `node_modules`, `.next`, `dist`, `build`, `out`, and `.cache`) to find every call site of the hovered method.

## Requirements

- VS Code `^1.103.0`
- An [OpenRouter](https://openrouter.ai) API key for AI-generated summaries

## Extension Settings

This extension contributes the following setting:

- `methodLens.anthropicApiKey`: Your OpenRouter API key (`openrouter.ai`) used for AI-generated doc summaries. Leave blank to disable AI summaries.

## Supported Languages

- JavaScript / JSX
- TypeScript / TSX
- PHP

## Release Notes

### 0.0.1

Initial release — hover inspection, sidebar panel, AI summaries, and workspace usage finder.
