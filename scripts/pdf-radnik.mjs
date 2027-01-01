// Kopira radnu datoteku PDF pregleda u javnu mapu, uvijek iste verzije kao biblioteka.
import { copyFileSync } from 'node:fs';
copyFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'public/pdf.worker.min.mjs');
