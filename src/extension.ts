import * as vscode from "vscode";
import { DocxEditorProvider } from "./docxEditorProvider";

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(DocxEditorProvider.register(context));
}

export function deactivate() {}
