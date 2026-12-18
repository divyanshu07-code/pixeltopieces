-- Allocate order numbers atomically across API instances.
CREATE SEQUENCE "order_number_seq" AS BIGINT START WITH 1001;

-- Existing orders may have gaps, so start above the largest suffix.
SELECT setval(
  'order_number_seq',
  GREATEST(1000, COALESCE(MAX(substring("order_number" from '[0-9]+$')::bigint), 1000)),
  true
)
FROM "orders"
WHERE "order_number" ~ '^PXP-[0-9]{4}-[0-9]+$';
