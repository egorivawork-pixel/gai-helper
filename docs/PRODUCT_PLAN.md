# Product plan — «ГАИ Помощник» Telegram Mini App

## 1. Product goal

Create a mobile-first reference and workflow tool for traffic-police work. It should make verified legal information easy to find and provide practical tools without presenting AI output as an official legal decision.

The first release is a Telegram Mini App. The Telegram bot is deliberately postponed. Until bot integration, the frontend runs as a standalone web preview and can be tested locally or on an HTTPS staging URL.

## 2. Information architecture

### Persistent bottom navigation

1. **Главная** — global search, quick links to core areas, recent materials, key tools and update summary.
2. **Поиск** — one search across all document types; filters by category, document type, status, date and authority; result snippets and source metadata.
3. **База** — structured document catalogue.
4. **Инструменты** — qualification workflow, fabula constructor, date/deadline calculators, checklists and later specialist calculators.
5. **Избранное** — saved documents, paragraphs, templates and personal shortcuts.

Profile/settings is opened from the top-right avatar, not a permanent sixth tab.

### Catalogue structure

- КоАП РФ: articles, parts, dispositions, sanctions, notes, linked articles and relevant procedural rules.
- ПДД РФ: chapters, clauses, definitions and appendices.
- ГОСТ and standards: designation, title, scope, status, effective date and permitted text/summary.
- Federal laws and other NPA: laws, government resolutions, presidential acts, departmental orders and administrative regulations relevant to the agreed scope.
- Signs and road markings: visual catalogue, number/name search, meaning, applicable rule and standard references.
- Practical guides: reviewed step-by-step materials linked to exact legal provisions.
- Forms and templates: editable structures; no fabricated facts and no auto-filled personal details.
- Glossary: terms, abbreviations and cross-links.

## 3. Main screens and behavior

### Home

- Global search at the top, available within one tap.
- Quick tiles: КоАП, ПДД, ГОСТ, Приказы/НПА.
- Work tools: qualification helper, fabula constructor, calculators and checklists.
- Recently opened documents and recently used tools.
- Legislation updates feed with effective-date labels.
- Small, persistent indication of the legal database's last successful update.

### Global search

- Search by article/paragraph number, title, exact phrase and natural-language keywords.
- Filters: source family, document type, current/historical version, effective date, issuing authority and topic.
- Results show title, identifier, snippet, current/historical status, effective date and source.
- Exact-match results rank above semantic results. Search must not mix a repealed version with a current one without a clear label.
- Search history is local to the user; clearing it is available.

### Document card

- Document title and official requisites.
- Version status: current, not yet in force, superseded, repealed or historical.
- Publication date, effective date, end date (if applicable), last checked timestamp.
- Full text or permitted extract, with article/paragraph anchors.
- Exact official source link and version metadata.
- Amendment history and related documents.
- Save, copy citation, share link and open source actions.
- Prominent warning if the content is a historical version or pending verification.

### Qualification assistant

- User describes the event and answers structured follow-up questions.
- The assistant separates established facts, assumptions and missing information.
- It retrieves candidate provisions from the selected date's valid legal versions.
- Each candidate result must show the exact source passage, effective dates, elements/conditions, exceptions and why it may apply.
- If the facts or sources are insufficient, it asks questions or abstains; it must not guess an article or invent facts.
- Output is a preliminary reference, not a formal decision. Human review remains mandatory.

### Fabula constructor

- Structured fields: date/time/place, established action/omission, person/vehicle identifiers only where necessary, factual sequence, evidence references and additional verified circumstances.
- Templates are versioned and linked to the applicable form/rule.
- Generated wording uses only entered facts. Empty fields remain empty; no invented witnesses, admissions, evidence, intent or legal conclusions.
- Draft can be edited, copied and exported later.
- Sensitive personal data should not be sent to external AI unless there is a lawful basis and explicit product design approval.

### Calculators

Initial candidates:
- General calendar-date arithmetic (non-legal helper).
- Legal deadline calculators only after the counting rules for each specific provision are independently verified and encoded.
- Fine/payment calculators only after checking current statutory text, exceptions and effective dates.
- Any calculation displays formula, inputs, source provision, version date and a warning about assumptions.

Never ship a generic “legal deadline” calculator that silently assumes calendar days or business days.

### Checklists and practical guides

- Checklists are attached to a specific workflow and legal version.
- Each item can link to the source rule and be marked complete.
- The user can distinguish a generic note from a legally required step.
- A guide must show author/reviewer, date checked, scope and limitations.

### Favorites and personal workspace

- Saved documents and passages, recent history, user notes and custom shortcuts.
- Local-first storage for the prototype; account sync only after backend and privacy design.
- Personal notes must be clearly separated from official legal content.

### Updates

- Feed of new acts, amendments, scheduled effective dates and superseded provisions.
- Filters by topic and source family.
- “What changed” summary must link to the exact before/after versions and source act.
- A legal editor reviews updates before marking them verified.

## 4. UX and visual design rules

- Mobile-first, optimized for 360–430 px wide devices; graceful layout from 320 px.
- Persistent bottom navigation with five destinations.
- Search accessible from the home screen and the search tab.
- One main action per screen; avoid deep menu nesting.
- Minimum 44 px touch targets, readable body text, high contrast and clear empty/error/loading states.
- Telegram safe-area and viewport adaptation; no content hidden behind the Telegram header, bottom bar or device insets. Initial product palette is intentionally dark and consistent.
- Use Telegram BackButton on detail/tool screens and native browser back as a fallback.
- Dark professional theme initially; support Telegram theme parameters and add a user theme override later.
- Use haptics sparingly for confirmations and navigation.
- Keep legal status, source and effective date visible rather than buried in a footer.

## 5. Data and content strategy

### Source hierarchy

1. Official publication and official legal-information portals (primary source for legal acts and publication metadata).
2. Official ministry/agency portals for departmental acts, explanations and public guidance.
3. Official standards catalogue for standards metadata and access terms.
4. Secondary legal reference systems only as discovery/cross-check tools, not as the canonical source unless licensing permits.

### Ingestion pipeline

1. Discover source document and record canonical URL and issuing authority.
2. Download official source or metadata through permitted interfaces.
3. Preserve raw source and checksum.
4. Parse text into document → chapter → article/paragraph hierarchy.
5. Store version metadata: adopted, published, effective-from, effective-to, status, amendment acts.
6. Compare versions and produce a change report.
7. Automated validation: structural checks, duplicate detection, date sanity, broken-link check.
8. Human review for high-impact changes and all practice guides.
9. Publish to production only after verification.

### Rights and content safeguards

Official laws and other official documents are excluded from copyright protection under Article 1259(6) of the Civil Code, but private annotations, editorial summaries, curated collections, databases, graphics and proprietary fabulas may have separate protection. We will not extract or redistribute the paid app's encrypted database, private annotations or proprietary templates. We will build our own source-backed catalogue and original templates, observing source access terms and database rights.

## 6. Technical architecture

### Frontend (current prototype)

- Vanilla JavaScript ES modules + HTML + CSS; static hosting, no build step or npm dependencies.
- Telegram WebApp JS integration for ready/expand, theme, safe-area-aware CSS, haptics and BackButton.
- Standalone browser mode for development before bot launch.
- Current demo records are interface fixtures only and are not legal content.

### Backend (next phase)

- Python FastAPI REST API.
- PostgreSQL for users, documents, versions, article hierarchy, source metadata, saved items and update events.
- PostgreSQL full-text search first; optional pgvector for semantic retrieval after reliable source indexing.
- Background worker/scheduler for source checks, parsing and change detection.
- Object storage for source files and snapshots.
- Admin review panel for content verification and publication.

### Core entities

- `source`: authority, canonical URL, source type, access terms, check schedule.
- `document`: stable document identity and requisites.
- `document_version`: exact text snapshot, publication/effective dates, status, checksum, source link.
- `document_node`: chapter/article/paragraph hierarchy and anchors.
- `amendment`: amending act and affected provisions.
- `guide`: original practical guide, reviewer, scope, legal references and review date.
- `template`: versioned form/fabula template and field schema.
- `user_saved_item`: saved document/paragraph/template.
- `update_event`: detected change, review state and user-facing summary.

### API candidates

- `GET /api/v1/search?q=&type=&as_of=`
- `GET /api/v1/documents/{id}`
- `GET /api/v1/documents/{id}/versions`
- `GET /api/v1/updates`
- `GET/POST/DELETE /api/v1/me/favorites`
- `POST /api/v1/tools/fabula-preview`
- `POST /api/v1/tools/date-arithmetic`
- `POST /api/v1/assistant/qualify` (only after retrieval and review controls exist)

## 7. Telegram integration (later; bot not in current scope)

- Host the Mini App over HTTPS.
- Configure the Mini App URL through BotFather / bot menu or direct Mini App link.
- Bot handles launch entry point, user notifications and optional commands; Mini App remains the primary interface.
- Send raw `Telegram.WebApp.initData` to backend and validate its signature server-side. Never trust `initDataUnsafe` for authentication or authorization.
- Do not require the bot to be implemented to continue frontend development and browser testing.

## 8. Privacy, security and reliability

- Collect only data necessary for app operation.
- Avoid storing personal data from real administrative cases in the prototype.
- Do not integrate with restricted police/government databases or bypass access controls.
- Encrypt transport, protect secrets server-side, rate-limit APIs and maintain minimal audit logs.
- Role-based admin access for source approval and publication.
- Every AI answer carries citations to exact versions; if retrieval fails, show “no reliable source found”.
- Separate demo/staging/production data.
- Back up source snapshots and database; monitor broken sources and stale documents.

## 9. Delivery roadmap

### Phase 0 — Product definition (this document)
- Product scope, navigation, module map, content and legal-data policy.

### Phase 1 — Frontend prototype (started)
- Main navigation and home screen.
- Demo catalogue and global search.
- Document detail and favorites.
- Fabula constructor, date arithmetic and checklist.
- Placeholder qualification module.

### Phase 2 — Legal content foundation
- Agree exact initial scope of laws and standards.
- Build source registry and ingestion pipeline.
- Import and validate first document families.
- Add effective-date/version display and search.

### Phase 3 — Practical workflows
- Add reviewed guides, signs/markings catalogue and validated calculators.
- Build admin review and update feed.

### Phase 4 — AI assistant
- Hybrid retrieval, strict source citations, clarification questions and abstention rules.
- Evaluate against reviewed scenarios; log and fix unsupported answers.

### Phase 5 — Telegram launch integration
- Build bot for launch and notifications only when the Mini App is ready.
- Validate Telegram initData on backend.
- HTTPS deployment, monitoring, backups and staged rollout.

## 10. Release gates

Do not label the product production-ready until:
- every legal document shown as current has verified source and effective date;
- historical and future versions are clearly distinguished;
- search returns exact citations;
- all calculators have tested legal rules and edge cases;
- fabula builder never invents facts;
- AI abstains when the source base is incomplete;
- security and privacy checks are complete;
- disclaimer and non-affiliation notice are visible.
