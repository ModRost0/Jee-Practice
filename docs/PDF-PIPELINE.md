# PDF ingestion and extraction

## Stages
1. Validate PDF signature, MIME type, byte size, page count, and encryption.
2. Inspect text spans, bounding boxes, embedded images, dimensions, and metadata with PyMuPDF.
3. Render pages when scanned content or faithful review imagery is needed.
4. Segment blocks and infer reading order, including multi-column layouts.
5. Detect candidate question starts and option labels using patterns plus spatial continuity.
6. Associate diagrams, tables, equations, and continuation blocks.
7. Produce source-preserving crops with page number and normalized coordinates.
8. Run OCR and optional specialist math OCR on candidate regions.
9. Normalize output into question text, options, equations, and metadata.
10. Score confidence and route ambiguous results to human review.
11. Persist source references, crops, OCR provenance, and processing events.

## Rules
- Original rendered/cropped pixels are authoritative for visual fidelity.
- OCR and model output are suggestions, not source truth.
- Never infer a correct answer key from the question statement.
- Do not discard diagrams or expressions because OCR cannot parse them.
- Low-confidence extraction remains in review and is not published automatically.
- Cross-page questions retain all relevant source pages and crops.

## Test fixtures
Before automatic extraction is enabled, add fixture PDFs for single-column, multi-column, scanned, diagram-heavy, and continuation cases.
