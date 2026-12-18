import React from "react";

// ckeditor5 v49 ships ESM only, which Jest's CommonJS transform rejects. The
// admin editor is never exercised by the tests that mount the app shell, so a
// no-op stand-in is enough — the real editor is untouched in the browser build.

const plugin = () => ({ pluginName: "stub" });

export const Paragraph = plugin;
export const Bold = plugin;
export const Italic = plugin;
export const Underline = plugin;
export const Strikethrough = plugin;
export const Heading = plugin;
export const List = plugin;
export const Link = plugin;
export const BlockQuote = plugin;
export const Table = plugin;
export const TableToolbar = plugin;
export const Alignment = plugin;

export const CKEditor = ({ children }) => <div data-testid="ckeditor">{children}</div>;

export const ClassicEditor = {};
export default { CKEditor, ClassicEditor };
