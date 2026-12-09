# Folio Icons

File and folder icons drawn as solid pictograms on a 16-pixel grid. Flat shapes, detail cut out as negative space,
color from a fixed set of twelve named inks.

![Folio in VS Code](https://raw.githubusercontent.com/divyanshkaranwork-source/ICon-repositry/claude/optimistic-wright-ibvcji/assets/preview-vscode-dark.png)

## Editions

| Icon theme | |
| --- | --- |
| **Folio Ink** | Twelve muted inks; related files share a hue |
| **Folio Graphite** | Monochrome; shape does all the work |
| **Folio Primary** | Red, blue and yellow, after Bauhaus posters |

Each edition ships a dark and a light set, and VS Code switches between them with your color theme.

![Folio editions](https://raw.githubusercontent.com/divyanshkaranwork-source/ICon-repositry/claude/optimistic-wright-ibvcji/assets/preview-editions.png)

## Commands

Open the Command Palette (`Ctrl/Cmd+Shift+P`) and type **Folio**:

| Command | |
| --- | --- |
| **Folio: Choose Edition** | Pick Ink, Graphite or Primary. Each previews as you move through the list; `Esc` puts back what you had. |
| **Folio: Choose Color Theme** | The same for **Folio Dark** and **Folio Light**. |
| **Folio: Open Icon Index** | Every icon with the names it matches, its construction on the 16-pixel grid and the ink it is printed in. Choosing an edition there applies it. |

A short walkthrough, **Get started with Folio**, opens from **Help → Welcome**.

The usual **Preferences: File Icon Theme** and **Preferences: Color Theme** pickers work too.

## Contents

- 388 file icons and 201 folder icons, each folder with an open state.
- 1,200+ file names, 1,100+ extensions and 6,600+ folder names, including `.name`, `_name` and `__name__` variants.
- Config badges (`tsconfig.json`, `vite.config.ts`), lock badges (`package-lock.json`, `Cargo.lock`), test files in
  their language's hue, Next.js route files, and agent files (`CLAUDE.md`, `AGENTS.md`, `.cursorrules`).
- Folders, the paper sheet and rectangular glyphs sit on whole pixels, so they stay sharp on 1× screens.
- **Folio Dark** and **Folio Light** color themes: warm ink and paper with one vermilion accent.
- Works in desktop VS Code and in the browser (vscode.dev, github.dev).

## Security and privacy

The extension writes only the `workbench.iconTheme` and `workbench.colorTheme` settings, makes no network requests
and collects nothing. Its webview runs under a sealed Content Security Policy and accepts nothing but an edition name.
It activates only when you run one of its commands, and works in Restricted Mode. See
[SECURITY.md](https://github.com/divyanshkaranwork-source/ICon-repositry/blob/claude/optimistic-wright-ibvcji/SECURITY.md).

## Also for GitHub

The same icons are available for GitHub in Chrome, Edge, Brave and Arc. See the
[repository](https://github.com/divyanshkaranwork-source/ICon-repositry).
