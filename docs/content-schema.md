# Content files

All scenario and feedback text lives in `content/` so PSY can edit it without touching code. The structure below is the contract between content and code; the build session may refine it but must keep it editable by a non-programmer and update this file when it changes.

Every text field exists per language (`tr`, `en`). Every item has `"status": "draft"` or `"reviewed"`; only PSY sets `reviewed`.

## SMS module — `content/sms.json`

The file holds the module status, the recap points shown on the end screen, and the list of messages in the order they are shown.

```json
{
  "status": "draft",
  "recap": [ { "tr": "…", "en": "…" } ],
  "items": [ /* SMS items, see below */ ]
}
```

### SMS item

```json
{
  "id": "sms-01",
  "status": "draft",
  "isSuspicious": true,
  "type": "bank-alert",
  "sender": { "tr": "…", "en": "…" },
  "text":   { "tr": "…", "en": "…" },
  "warningSigns": [
    { "tr": "…", "en": "…" }
  ],
  "feedbackCorrect":   { "tr": "…", "en": "…" },
  "feedbackIncorrect": { "tr": "…", "en": "…" },
  "safeAction": { "tr": "…", "en": "…" }
}
```

How it is shown: the `feedbackCorrect` or `feedbackIncorrect` sentence (depending on the user's answer), then the `warningSigns` as a list, then `safeAction` under "What to do". Links ending in `.example` are shown styled like a link but do nothing.

Rules: invented sender names and numbers only; phone numbers masked with X (e.g. `0 5XX XXX XX 47`); links use the reserved `.example` domain and are displayed as text, never as working links. Feedback is two to three short sentences: warning sign first, then the safe action. Legitimate items have an empty `warningSigns` list and feedback that explains why they are fine.

## Phone-call scenario — `content/call.json`

```json
{
  "id": "call-01",
  "status": "draft",
  "callerName": { "tr": "Bilinmeyen numara", "en": "Unknown number" },
  "callerNumber": "0 8XX XXX XX 00",
  "recap": [ { "tr": "…", "en": "…" } ],
  "start": "n1",
  "nodes": {
    "n1": {
      "speaker": "caller",
      "text": { "tr": "…", "en": "…" },
      "choices": [
        {
          "label": { "tr": "…", "en": "…" },
          "safe": false,
          "feedback": { "tr": "…", "en": "…" },
          "next": "n2"
        }
      ]
    },
    "end": { "summary": { "tr": "…", "en": "…" } }
  }
}
```

Five decision points. Each choice has short feedback on why it is safer or riskier. A node with `choices` is a decision point; a node with `summary` is an ending (there can be more than one). Every `next` must name a node, and every path must reach an ending; `npm test` checks this and that every path has five decision points.

In the draft, every choice moves on to the next decision point, so the user sees all five. The safe "hang up" choices say so in their feedback ("in real life this is the safest thing to do; in this exercise we carry on…"). When a choice is risky, the screen also shows the safe choice(s) of that decision point under "The safer answer".

## Pre/post-test forms — `content/tests/*.json`

Every file in `content/tests/` becomes a form on the test screen (sorted by file name). The forms have **no answer key** and the product never scores them; `npm test` rejects a `correct` or `answer` field. At the end the chosen option letters are shown for the facilitator to copy onto the paper form.

```json
{
  "id": "form-a",
  "status": "draft",
  "title": { "tr": "Form A", "en": "Form A" },
  "questions": [
    {
      "id": "a1",
      "text": { "tr": "…", "en": "…" },
      "options": [
        { "id": "a", "label": { "tr": "…", "en": "…" } },
        { "id": "b", "label": { "tr": "…", "en": "…" } }
      ]
    }
  ]
}
```

Option ids are shown as letters (`a` → A).

## UI strings

All interface strings (buttons, headings, progress text, welcome and summary screens) are in `content/ui.<lang>.json`.
