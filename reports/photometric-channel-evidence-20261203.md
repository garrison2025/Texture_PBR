# Photometric channel diagnostics evidence — 2026-12-03

Current real-photo run 47074840581, both jobs successful, actual artifacts 15704185688 (Plaster), 15702453629 (Snowman) read. Source dataset and attribution: DIR, CC BY 4.0, https://huggingface.co/datasets/SeokjunChoi/display-inverse-rendering-dataset . Four source images and scanned truth per object; both encodings and all four fixed channels reported, no ground-truth-based default selection. Full-image invalid reason counters include the background, not only the valid scan mask.

| Object | Encoding | Channel | Scan-mask valid coverage | Mean angular error | P95 angular error |
|---|---|---|---:|---:|---:|
| Plaster | linear | luma | 73.60% | 16.15° | 38.31° |
| Plaster | linear | red | 69.76% | 16.12° | 38.69° |
| Plaster | linear | green | 74.45% | 16.16° | 38.37° |
| Plaster | linear | blue | 63.91% | 17.89° | 40.72° |
| Plaster | sRGB | luma | 31.42% | 25.11° | 58.49° |
| Plaster | sRGB | red | 29.80% | 23.48° | 53.53° |
| Plaster | sRGB | green | 30.92% | 25.47° | 59.89° |
| Plaster | sRGB | blue | <0.01% | 6.37° | 6.37° |
| Snowman | linear | luma | 2.19% | 28.90° | 73.44° |
| Snowman | linear | red | 3.17% | 31.03° | 75.14° |
| Snowman | linear | green | 2.48% | 27.55° | 64.17° |
| Snowman | linear | blue | 2.56% | 27.70° | 66.06° |
| Snowman | sRGB | luma | 39.24% | 26.65° | 50.11° |
| Snowman | sRGB | red | 28.80% | 27.42° | 51.89° |
| Snowman | sRGB | green | 43.79% | 25.90° | 50.51° |
| Snowman | sRGB | blue | 9.79% | 31.69° | 51.34° |

Different valid masks mean errors are not directly comparable across channel rows. Plaster blue sRGB coverage is effectively zero, not a high-accuracy solution. No lower residual/validity thresholds or automatic best-channel selection. True 16-bit grayscale input support independently tested using known synthetic light observations and actual browser PNG import. Real dataset inputs were RGB8. Original cardinal-light physical sample and final physical accuracy remain open.

## Visual review verification

Current independently recomputed evidence digest records 84 recipe pairs / 168 PNGs. An actual reviewer can supply the offline review JSON; the release gate requires all current image digests, matching source run and generator, complete 84 records, scores, total and evidence descriptions. The check detects stale or inconsistent records; it cannot establish reviewer identity or truthfulness by itself. Existing provisional AI review stays unapproved. No new routes or scheduled jobs.
