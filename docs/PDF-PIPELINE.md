# Offline PDF ingestion and extraction

## Local pipeline

1. Validate the PDF signature, file size, page count, and encryption state.
2. Store the original PDF under the local data directory.
3. Inspect text spans, bounding boxes, embedded images, dimensions, and metadata with PyMuPDF.
4. Render every page to a PNG for source-faithful inspection.
5. For pages without embedded text, optionally run Tesseract OCR locally if its executable and language data are installed.
6. Detect candidate question starts and option labels with conservative text heuristics.
7. Associate nearby text blocks and crop their source region from the original page.
8. Store extracted text, page references, crops, and detected options in the local SQLite file.
9. Show each candidate beside its original crop for manual correction.

## Correctness rules

- Original PDF pixels remain the source of truth.
- OCR output is a suggestion and may contain errors, especially in equations and subscripts.
- Question boundaries are heuristic; verify every candidate before using it in practice.
- Never infer or auto-fill a correct answer key from the question statement.
- Do not discard original page images when text extraction fails.
- A question that spans pages or includes a distant diagram may need manual correction.

## Current limitations

- Two-column reading order is not yet reliably reconstructed.
- Cross-page continuation detection is not yet implemented.
- Diagram/table association is limited to the text block's bounding region.
- Tesseract OCR is optional and depends on a local binary and language packs.
- Mathematical OCR is not provided; inspect the preserved crop and manually correct the text.

## Future local improvements

- Layout-aware column segmentation and question-boundary scoring.
- Manual crop adjustment and merge/split candidate tools.
- Local OCR confidence display and per-question provenance.
- Offline export/import of the complete question library.
