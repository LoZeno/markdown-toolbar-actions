# What to check in this library

Report every real problem, small ones too. Give the text, selection and button that show it, and the wrong result.

- Pressing a button twice gives the original text back, except for the exceptions listed in `README.md` under Rules and
  Known limits.
- The returned selection covers the same words. A caret stays in place.
- Try: empty text, a caret only, several lines, CRLF, tabs, emoji, quotes, nested lists, code blocks, links and escaped
  characters.
- New marks must not break Bold, Italic, headings or lists.
- `press`, `buttons`, `readEmphasis` and existing button names are public. Report any change that breaks a host.
- Do not report the known limits in `README.md`, or style that Prettier and oxlint already check.
- Do not review `bundle/`. It is built from `src/`.
