import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

export class MethodLensSidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'method-lens.sidebar';
  private _view?: vscode.WebviewView;

  constructor(private readonly _extensionUri: vscode.Uri) {}

  resolveWebviewView(webviewView: vscode.WebviewView) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri],
    };

    webviewView.webview.html = this._getHtml();

    // Handle messages from webview
    webviewView.webview.onDidReceiveMessage(async (message) => {
      if (message.type === 'openFile') {
        try {
          const fileUri = vscode.Uri.file(message.filePath);
          const doc = await vscode.workspace.openTextDocument(fileUri);
          const editor = await vscode.window.showTextDocument(doc, {
            preview: false,
            viewColumn: vscode.ViewColumn.One,
          });

          const lineNumber = message.line - 1;
          const range = new vscode.Range(lineNumber, 0, lineNumber, 0);
          editor.selection = new vscode.Selection(range.start, range.end);
          editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
        } catch (err) {
          vscode.window.showErrorMessage(
            `method-lens: Could not open file — ${err}`,
          );
        }
      }
    });
  }

  // Called from extension.ts to update the sidebar
  public update(data: {
    methodName: string;
    docComment: string | null;
    aiSummary?: string | null;
    usages: { fileName: string; line: number; filePath: string }[];
  }) {
    if (this._view) {
      this._view.webview.postMessage({ type: 'update', data });
    }
  }

  private _getHtml(): string {
    const htmlPath = path.join(
      this._extensionUri.fsPath,
      'src',
      'webview',
      'index.html',
    );
    return fs.readFileSync(htmlPath, 'utf8');
  }
}
