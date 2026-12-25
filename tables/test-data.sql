-- For your laptop only. Every business, payment and penny in here is invented.
insert into entries (entry, at, lines) values
  ('payment:pay_breakfast0000001', now() - interval '3 days', '{"bank": 1250, "biz_cornercafe000001": -1228, "fees": -22}'),
  ('payment:pay_birthdaycake0002', now() - interval '3 days', '{"bank": 2800, "biz_cornercafe000001": -2756, "fees": -44}'),
  ('payment:pay_twelveroses00003', now() - interval '2 days', '{"bank": 3600, "biz_flowershop000002": -3545, "fees": -55}'),
  ('refund:ref_coldcoffee000001', now() - interval '2 days', '{"bank": -350, "biz_cornercafe000001": 350}'),
  ('payout:out_cornercafe000001', now() - interval '1 day', '{"bank": -3634, "biz_cornercafe000001": 3634}');

insert into bank_figures (day, balance, said) values (current_date - 1, 3666, now() - interval '1 day');
