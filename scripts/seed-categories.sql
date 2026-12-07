INSERT INTO categories (name, slug) VALUES
  ('Xe cộ', 'xe-co'),
  ('Đồ điện tử', 'do-dien-tu'),
  ('Nội thất', 'noi-that'),
  ('Sách', 'sach')
ON CONFLICT (slug) DO NOTHING;
