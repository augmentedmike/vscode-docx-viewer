import * as vscode from "vscode";
import * as mammoth from "mammoth";

export class DocxEditorProvider implements vscode.CustomReadonlyEditorProvider {
  private static readonly viewType = "docxViewer.preview";

  static register(context: vscode.ExtensionContext): vscode.Disposable {
    return vscode.window.registerCustomEditorProvider(
      DocxEditorProvider.viewType,
      new DocxEditorProvider(context),
      {
        webviewOptions: { retainContextWhenHidden: true },
        supportsMultipleEditorsPerDocument: true,
      }
    );
  }

  constructor(private readonly context: vscode.ExtensionContext) {}

  async openCustomDocument(uri: vscode.Uri): Promise<vscode.CustomDocument> {
    return { uri, dispose() {} };
  }

  async resolveCustomEditor(
    document: vscode.CustomDocument,
    webviewPanel: vscode.WebviewPanel
  ): Promise<void> {
    webviewPanel.webview.options = { enableScripts: true };

    const render = async () => {
      try {
        const fileData = await vscode.workspace.fs.readFile(document.uri);
        const result = await mammoth.convertToHtml(
          { buffer: Buffer.from(fileData) },
          {
            convertImage: mammoth.images.imgElement((image) =>
              image.read("base64").then((data) => ({
                src: `data:${image.contentType};base64,${data}`,
              }))
            ),
          }
        );

        const warnings = result.messages
          .filter((m) => m.type === "warning")
          .map((m) => m.message);

        webviewPanel.webview.html = buildHtml(
          result.value,
          document.uri,
          warnings
        );
      } catch (err: any) {
        webviewPanel.webview.html = buildErrorHtml(err.message ?? String(err));
      }
    };

    await render();

    const watcher = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(document.uri, "*")
    );
    watcher.onDidChange(() => render());
    webviewPanel.onDidDispose(() => watcher.dispose());
  }
}

function buildHtml(
  body: string,
  uri: vscode.Uri,
  warnings: string[]
): string {
  const filename = uri.path.split("/").pop() ?? "document";
  const warningBanner =
    warnings.length > 0
      ? `<div class="warnings">${warnings.map((w) => `<p>${escapeHtml(w)}</p>`).join("")}</div>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy"
  content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;">
<title>${escapeHtml(filename)}</title>
<style>
  :root {
    --bg: #1e1e1e;
    --fg: #d4d4d4;
    --accent: #569cd6;
    --border: #333;
    --warn-bg: #3e2e00;
    --warn-fg: #ffcc02;
  }
  @media (prefers-color-scheme: light) {
    :root {
      --bg: #ffffff;
      --fg: #1e1e1e;
      --accent: #0066b8;
      --border: #e0e0e0;
      --warn-bg: #fff8e1;
      --warn-fg: #795500;
    }
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background: var(--bg);
    color: var(--fg);
    padding: 2rem;
    line-height: 1.6;
    max-width: 50rem;
    margin: 0 auto;
  }
  .header {
    border-bottom: 1px solid var(--border);
    padding-bottom: 0.75rem;
    margin-bottom: 1.5rem;
    font-size: 0.8rem;
    opacity: 0.6;
  }
  .warnings {
    background: var(--warn-bg);
    color: var(--warn-fg);
    border-radius: 4px;
    padding: 0.75rem 1rem;
    margin-bottom: 1.5rem;
    font-size: 0.85rem;
  }
  .warnings p + p { margin-top: 0.25rem; }
  .content h1, .content h2, .content h3,
  .content h4, .content h5, .content h6 {
    color: var(--accent);
    margin-top: 1.5em;
    margin-bottom: 0.5em;
  }
  .content p { margin-bottom: 0.75em; }
  .content table {
    border-collapse: collapse;
    width: 100%;
    margin-bottom: 1em;
  }
  .content th, .content td {
    border: 1px solid var(--border);
    padding: 0.5em 0.75em;
    text-align: left;
  }
  .content img {
    max-width: 100%;
    height: auto;
    border-radius: 4px;
    margin: 0.5em 0;
  }
  .content ul, .content ol {
    margin-left: 1.5em;
    margin-bottom: 0.75em;
  }
  .content blockquote {
    border-left: 3px solid var(--accent);
    padding-left: 1em;
    margin: 0.75em 0;
    opacity: 0.85;
  }
  .content a { color: var(--accent); }
</style>
</head>
<body>
  <div class="header">${escapeHtml(filename)}</div>
  ${warningBanner}
  <div class="content">${body}</div>
</body>
</html>`;
}

function buildErrorHtml(message: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #1e1e1e; color: #f48771;
    display: flex; align-items: center; justify-content: center;
    height: 100vh; margin: 0;
  }
  .error { text-align: center; max-width: 30rem; }
  h2 { margin-bottom: 0.5rem; }
  p { opacity: 0.8; font-size: 0.9rem; }
</style>
</head>
<body>
  <div class="error">
    <h2>Failed to open document</h2>
    <p>${escapeHtml(message)}</p>
  </div>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
