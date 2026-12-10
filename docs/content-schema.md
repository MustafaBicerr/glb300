# Content files

All scenario and feedback text lives in `content/` so PSY can edit it without touching code. The structure below is the contract between content and code; the build session may refine it but must keep it editable by a non-programmer and update this file when it changes.

Every text field exists per language (`tr`, `en`). Every item has `"status": "draft"` or `"reviewed"`; only PSY sets `reviewed`.

## SMS item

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

Rules: invented sender names and numbers only; links use the reserved `.example` domain and are displayed as text, never as working links. Feedback is two to three short sentences: warning sign first, then the safe action. Legitimate items have an empty `warningSigns` list and feedback that explains why they are fine.

## Phone-call scenario

```json
{
  "id": "call-01",
  "status": "draft",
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

Five decision points. Each choice has short feedback on why it is safer or riskier. A choice that ends the call safely may point to `end`.

## UI strings

All interface strings (buttons, headings, progress text, welcome and summary screens) are in `content/ui.<lang>.json`.
