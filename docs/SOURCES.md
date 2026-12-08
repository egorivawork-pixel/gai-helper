# Источники нормативных данных

This registry is a starting point for the ingestion/review pipeline. It is not a claim that every source exposes a bulk-download API or permits unrestricted republication of every attached file.

| Source | Intended use | Handling rule |
|---|---|---|
| https://pravo.gov.ru/ | Official publication of legal acts and texts with amendments | Primary legal source; preserve exact publication link, act metadata and version dates. |
| https://pravo-minjust.ru/ | Ministry of Justice legal acts portal | Secondary official structured discovery source; verify the document's publication and current status against primary publication data. |
| https://protect.gost.ru/ | Rosstandart portal and Federal Information Fund of Standards | Use for standard identifiers, metadata, publication and status. Check access conditions before storing or redistributing full standard text. |
| https://new.gostinfo.ru/catalog | Federal Information Fund standards catalog | Discovery and catalogue navigation; verify usage terms for full-text documents. |
| https://www.consultant.ru/ and https://www.garant.ru/ | Cross-check, navigation and research | Do not assume the right to bulk copy or redistribute proprietary commentary, database structure or licensed texts. |

## Required fields for each imported document

- Stable internal ID and canonical source URL.
- Issuing authority, act type, number, date and title.
- Official publication date and source publication identifier where available.
- Effective-from / effective-to dates and current/historical/future status.
- Exact source snapshot and checksum.
- Parsed hierarchy (section, chapter, article, part, paragraph, appendix).
- Amendment history and links to amending acts.
- Date/time last checked, parser version, validation status and human reviewer.

## Publication rule

A document may be labelled **current** only after its official source, exact version and effective date have been verified. A source outage or failed update must never silently leave an old version marked as current. Show a stale-data warning instead.
