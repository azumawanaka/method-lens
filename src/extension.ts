import * as vscode from 'vscode';
import * as path from 'path';
import { MethodLensSidebarProvider } from './sidebarProvider';
import { generateAISummary } from './aiSummary';
import { extractMethodBody } from './methodExtractor';

export function activate(context: vscode.ExtensionContext) {
  console.log('method-lens is now active!');

  // Register Sidebar
  const sidebarProvider = new MethodLensSidebarProvider(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      MethodLensSidebarProvider.viewType,
      sidebarProvider,
    ),
  );

  const hoverProvider = vscode.languages.registerHoverProvider(
    ['php', 'javascript', 'typescript', 'javascriptreact', 'typescriptreact'],
    {
      async provideHover(document, position) {
        const wordRange = document.getWordRangeAtPosition(position, /[\w$]+/);
        if (!wordRange) return;

        const hoveredWord = document.getText(wordRange);

        const skipWords = [
          'const',
          'let',
          'var',
          'if',
          'else',
          'return',
          'function',
          'class',
          'import',
          'export',
          'from',
          'default',
          'true',
          'false',
          'null',
          'undefined',
          'this',
          'new',
          'await',
          'async',
          'for',
          'while',
          'switch',
          'case',
          'break',
          'continue',
          'type',
          'interface',
          'extends',
          'implements',
          'static',
          'public',
          'private',
          'protected',
          'readonly',
          'typeof',
          'keyof',
        ];
        if (skipWords.includes(hoveredWord)) return;

        const symbolType = detectSymbolType(document, position);
        if (symbolType === 'variable' || symbolType === 'unknown') return;

        const docComment = extractDocComment(document, position);
        const usages = await findUsages(hoveredWord, document.uri);

        // If no doc comment — generate AI summary
        let aiSummary: string | null = null;
        if (!docComment) {
          const methodBody = extractMethodBody(document, position);

          // Show loading state in sidebar first
          sidebarProvider.update({
            methodName: hoveredWord,
            docComment,
            aiSummary: '⏳ Generating AI summary...',
            usages,
          });

          aiSummary = await generateAISummary(hoveredWord, methodBody);
        }

        // Update sidebar with final data
        sidebarProvider.update({
          methodName: hoveredWord,
          docComment,
          aiSummary,
          usages,
        });

        // Clean minimal hover popup
        const markdown = new vscode.MarkdownString();
        markdown.isTrusted = true;
        markdown.supportHtml = true;

        // Header
        markdown.appendMarkdown(`### 📌 \`${hoveredWord}\`\n\n`);

        // Divider
        markdown.appendMarkdown(`---\n\n`);

        // Doc status
        if (docComment) {
          const firstLine = docComment.split('\n')[0].trim();
          markdown.appendMarkdown(`📄 ${firstLine}\n\n`);
        } else {
          markdown.appendMarkdown(`🤖 _AI summary generating..._\n\n`);
        }

        // Usages count
        if (usages.length > 0) {
          markdown.appendMarkdown(
            `🔗 **${usages.length}** usage${usages.length > 1 ? 's' : ''} found\n\n`,
          );
        } else {
          markdown.appendMarkdown(`🔍 _No usages found_\n\n`);
        }

        // Hint
        markdown.appendMarkdown(`---\n\n`);
        markdown.appendMarkdown(`_👈 See **Method Lens** panel for details_`);

        return new vscode.Hover(markdown, wordRange);
      },
    },
  );

  context.subscriptions.push(hoverProvider);
}

// ─── Detect if hovered word is a function/method or just a variable ───────────
function detectSymbolType(
  document: vscode.TextDocument,
  position: vscode.Position,
): 'function' | 'method' | 'variable' | 'unknown' {
  const currentLine = document.lineAt(position.line).text;
  const wordRange = document.getWordRangeAtPosition(position, /[\w$]+/);
  if (!wordRange) return 'unknown';

  const word = document.getText(wordRange);

  const fnPatterns = [
    new RegExp(`const\\s+${word}\\s*=\\s*(async\\s*)?\\(`),
    new RegExp(`function\\s+${word}\\s*\\(`),
    new RegExp(
      `(public|private|protected|static)?\\s*function\\s+${word}\\s*\\(`,
    ),
    new RegExp(`^\\s*${word}\\s*\\(`),
    new RegExp(`${word}\\s*=\\s*(async\\s*)?\\(`),
    new RegExp(`const\\s+${word}\\s*=\\s*useCallback\\(`),
    new RegExp(`const\\s+${word}\\s*=\\s*useMemo\\(`),
    new RegExp(`const\\s+${word}\\s*=\\s*useRef\\(`),
    new RegExp(`const\\s+${word}\\s*=\\s*use[A-Z]\\w*\\(`),
  ];

  for (const pattern of fnPatterns) {
    if (pattern.test(currentLine)) return 'function';
  }

  const startLine = Math.max(0, position.line - 1);
  const endLine = Math.min(document.lineCount - 1, position.line + 1);

  for (let i = startLine; i <= endLine; i++) {
    const lineText = document.lineAt(i).text;
    for (const pattern of fnPatterns) {
      if (pattern.test(lineText)) return 'function';
    }
  }

  const varPatterns = [
    new RegExp(`const\\s+${word}\\s*=\\s*\\[`),
    new RegExp(`const\\s+${word}\\s*=\\s*\\{`),
    new RegExp(`const\\s+${word}\\s*=\\s*['"\`]`),
    new RegExp(`const\\s+${word}\\s*=\\s*\\d`),
    new RegExp(`let\\s+${word}\\s*=`),
    new RegExp(`var\\s+${word}\\s*=`),
  ];

  for (const pattern of varPatterns) {
    if (pattern.test(currentLine)) return 'variable';
  }

  return 'unknown';
}

// ─── Extract PHPDoc / JSDoc comment above method ──────────────────────────────
function extractDocComment(
  document: vscode.TextDocument,
  position: vscode.Position,
): string | null {
  const lines: string[] = [];
  let line = position.line - 1;
  let insideComment = false;

  while (line >= 0) {
    const lineText = document.lineAt(line).text.trim();

    if (lineText.endsWith('*/')) {
      insideComment = true;
    }

    if (insideComment) {
      const cleaned = lineText
        .replace(/^\/\*\*/, '')
        .replace(/^\*\//, '')
        .replace(/^\*\s?/, '')
        .trim();

      if (cleaned) lines.unshift(cleaned);
    }

    if (lineText.startsWith('/**')) {
      break;
    }

    if (!insideComment) break;
    line--;
  }

  return lines.length > 0 ? lines.join('\n\n') : null;
}

// ─── Scan workspace files for usages of a method ─────────────────────────────
async function findUsages(
  methodName: string,
  currentFile: vscode.Uri,
): Promise<{ fileName: string; line: number; filePath: string }[]> {
  const results: { fileName: string; line: number; filePath: string }[] = [];

  const files = await vscode.workspace.findFiles(
    '**/*.{js,jsx,ts,tsx,php}',
    '{**/node_modules/**,**/.next/**,**/dist/**,**/build/**,**/out/**,**/.cache/**}',
  );

  for (const fileUri of files) {
    try {
      const fileDoc = await vscode.workspace.openTextDocument(fileUri);
      const text = fileDoc.getText();
      const lines = text.split('\n');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const regex = new RegExp(`\\b${methodName}\\b`, 'g');
        const isCurrentFile = fileUri.fsPath === currentFile.fsPath;

        if (regex.test(line)) {
          if (
            isCurrentFile &&
            (line.includes(`const ${methodName}`) ||
              line.includes(`function ${methodName}`) ||
              line.includes(`public function ${methodName}`) ||
              line.includes(`private function ${methodName}`) ||
              line.includes(`protected function ${methodName}`) ||
              line.includes(`${methodName} = useCallback`) ||
              line.includes(`${methodName} = useMemo`))
          ) {
            continue;
          }

          results.push({
            fileName: path.basename(fileUri.fsPath),
            line: i + 1,
            filePath: fileUri.fsPath,
          });
        }
      }
    } catch (e) {
      continue;
    }
  }

  return results;
}

export function deactivate() {}
