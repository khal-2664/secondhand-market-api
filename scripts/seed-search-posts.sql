DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users) THEN
    RAISE EXCEPTION 'Cần có ít nhất một tài khoản trước khi sinh dữ liệu thử';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM categories) THEN
    RAISE EXCEPTION 'Cần có danh mục trước khi sinh dữ liệu thử';
  END IF;
END $$;

INSERT INTO posts (
  id,
  title,
  description,
  price,
  status,
  seller_id,
  category_id,
  created_at
)
SELECT
  gen_random_uuid(),
  titles[1 + (g % 5)],
  'Tin đăng dữ liệu thử cho tìm kiếm và phân trang',
  10000 + ((g * 37) % 5000000),
  'available',
  seller_id,
  category_ids[1 + (g % array_length(category_ids, 1))],
  now() - ((g % 20000) * interval '1 minute')
FROM generate_series(1, 50000) AS g,
LATERAL (
  SELECT
    (SELECT id FROM users ORDER BY created_at ASC LIMIT 1) AS seller_id,
    ARRAY(SELECT id FROM categories ORDER BY name ASC) AS category_ids,
    ARRAY[
      'Xe máy Wave 110',
      'iPhone 13 còn mới',
      'Xe đạp Asama',
      'Laptop Dell cũ',
      'Tủ lạnh Toshiba'
    ] AS titles
) AS params
WHERE seller_id IS NOT NULL;
