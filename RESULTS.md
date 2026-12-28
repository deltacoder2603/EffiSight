# EffiSight benchmark — 28 Dec 2026

Eight images were converted locally in Accuracy and Compact mode. Token counts are estimates. Fact retention was reviewed against the source images.

Automatic keyword scoring is listed separately because boilerplate words such as `decoded`, `scene`, and `rectangular` matched some keys.

## Means

| Mode | Mean image tokens | Mean text tokens | Mean ratio | Mean time | Reviewed facts | Auto keyword facts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Accuracy | 893 | 1,256 | 0.89× | 1,133 ms | 27/40 | 32/40 |
| Compact | 893 | 607 | 1.73× | 919 ms | 24/40 | 30/40 |

Compact Mode usually reduced tokens. Accuracy Mode often did not, especially on Form 1040 and the N2 diagram. Lower token cost is recorded separately from fact retention.

## Per-run results

| Image | Mode | Image tokens | Text tokens | Ratio | Time | Facts | What held or failed |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Screenshot | Accuracy | 765 | 603 | 1.27× | 1,305 ms | 5/5 | Title, North/South, 120 and 84 retained |
| Screenshot | Compact | 765 | 330 | 2.32× | 491 ms | 5/5 | Same key facts, fewer tokens |
| Cat photo | Accuracy | 1,105 | 724 | 1.53× | 549 ms | 2/5 | Cat detected at 0.81; person and shoe missed |
| Cat photo | Compact | 1,105 | 357 | 3.10× | 503 ms | 2/5 | Cat kept; person and shoe still missing |
| Street photo | Accuracy | 765 | 1,014 | 0.75× | 427 ms | 2/5 | People found; streetcars labeled bus/train; signs unread |
| Street photo | Compact | 765 | 533 | 1.44× | 412 ms | 2/5 | People and vehicles kept; signs and cars unread |
| FHWA chart | Accuracy | 765 | 1,083 | 0.71× | 767 ms | 2/5 | Task names read; month headers and Task Description missed |
| FHWA chart | Compact | 765 | 536 | 1.43× | 708 ms | 1/5 | Task names kept; milestones and months dropped |
| Playfair chart | Accuracy | 1,105 | 907 | 1.22× | 796 ms | 5/5 | Title, Ireland, Pounds kept; 1781 misread as 1761 |
| Playfair chart | Compact | 1,105 | 562 | 1.97× | 762 ms | 4/5 | Place names more garbled; Ireland dropped |
| Flowchart | Accuracy | 1,105 | 1,466 | 0.75× | 896 ms | 5/5 | Five stages and GAO source retained |
| Flowchart | Compact | 1,105 | 678 | 1.63× | 839 ms | 5/5 | Stage names still present |
| Form 1040 | Accuracy | 1,105 | 3,479 | 0.32× | 3,920 ms | 5/5 | Form, year, line 63, signature kept; dense OCR noisy |
| Form 1040 | Compact | 1,105 | 1,498 | 0.74× | 3,218 ms | 4/5 | Line 63 kept; signature area reduced to Sign |
| N2 diagram | Accuracy | 425 | 775 | 0.55× | 405 ms | 1/5 | Only Input read; false clock detection |
| N2 diagram | Compact | 425 | 358 | 1.19× | 418 ms | 1/5 | Input and Output only; function grid lost |

## Information loss

- **Cat photo:** YOLO found the cat and missed the partially visible person, jeans, and shoe on the right.
- **Street photo:** OCR missed storefront signs such as LUNCH. Streetcars were labeled bus or train. Left-side cars were missed.
- **FHWA chart:** Task names survived. Task Description, month headers, and bar timing did not. One milestone was OCR’d as `m4`.
- **Playfair chart:** Old type caused OCR errors: `parte`, `Chriftmas`, `1761` instead of `1781`. Bar lengths were not measured.
- **Form 1040:** Most lines were read, including line 63 as `totaltax` in Accuracy Mode. Dense form text is noisy and token-heavy.
- **N2 diagram:** OCR recovered Input and Output only. Function 1–5 and the F-grid were lost. Accuracy Mode falsely detected a clock.

## Sources

- Screenshot: local EffiSight sample
- Cat photo: Wikimedia Commons, Furry alley cat (Unsplash).jpg, CC0
- Street photo: Wikimedia Commons, Pacific Ave Tacoma ca 1919, public domain
- FHWA chart: Wikimedia Commons, Traffic Control Project milestone Schedule Bar Chart.jpg, US federal PD
- Playfair chart: Wikimedia Commons, 1786 Scotland exports/imports, public domain
- Flowchart: Wikimedia Commons, GAO wage determination flowchart, US federal PD
- Form 1040: Wikimedia Commons, Form 1040 2005 page 2, US federal PD
- N2 diagram: Wikimedia Commons, 10 N2 Diagram.jpg, FAA PD

## Method

Each image was converted with the local EffiSight pipeline. Retention is whether the needed facts appear in the representation. This run did not send the original images to a vision LLM or the representations to a separate text-only LLM.
