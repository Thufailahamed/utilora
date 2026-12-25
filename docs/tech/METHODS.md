# Tech: methods

## Score

Version 1.0. A field is the share of products in the category with a worse value. Ties count half. A group is the mean of its known fields. The score is the weighted mean of the known groups. No score is shown when less than 60% of the weight has data, or when a field has fewer than 25 known values. Price and advertising have no part in it.

## Benchmarks

Medians of runs that people submitted to Blender Open Data. A device needs the minimum number of runs stored in `bench.json`. The page shows the middle half of the results as a line. A rendering result does not predict a frame rate, so no page claims one.

## Compatibility

`packages/tech-engine/compat.ts`, version 1.0. Four answers: compatible, compatible with conditions, not compatible, not enough information. A missing fact always gives the last one. Socket matches are followed by generation rules for LGA1151, LGA1200, LGA1700, AM4 and AM5.

## Power

The sum of the rated CPU and graphics power and fixed allowances for other parts. The suggestion adds half again and rounds up to 50 W. It is empty when a rating is unknown.

## Games

Requirements come from the maker's own page, with the date of the check. Chips are compared by their Blender medians. Results within 20% are "too close to call", and within 40% when the makers differ. There are no predicted frame rates.

## AI memory

Weights are parameters × bits ÷ 8. The conversation cache is 2 × layers × key-value heads × head size × tokens × 2 bytes. 0.8 GB is added for working space. Models with a compressed or unknown cache say so, and the cache is left out.

## Price drops

A price is called lower only when it is at least 5% under the average of the last 30 days, and 14 of those days were recorded.
