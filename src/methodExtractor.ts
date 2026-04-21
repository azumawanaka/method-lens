import * as vscode from 'vscode';

export function extractMethodBody(
  document: vscode.TextDocument,
  position: vscode.Position,
): string {
  const totalLines = document.lineCount;
  const lines: string[] = [];

  // Start from current line, capture up to 30 lines
  let braceCount = 0;
  let started = false;
  let captured = 0;
  const maxLines = 30;

  for (let i = position.line; i < totalLines && captured < maxLines; i++) {
    const lineText = document.lineAt(i).text;
    lines.push(lineText);
    captured++;

    for (const char of lineText) {
      if (char === '{') {
        braceCount++;
        started = true;
      } else if (char === '}') {
        braceCount--;
      }
    }

    // Stop when we've closed the function body
    if (started && braceCount === 0) break;
  }

  return lines.join('\n');
}
