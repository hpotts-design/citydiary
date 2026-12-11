-- Demo community for CityDiary: more people, fuller lists and memories, so
-- the shared city looks lived in. Generated (fixed random seed); safe to re-run.
--
--   * 8 more demo people (Maya, Jordan, Priya, Diego, Kenji, Nora, Theo, Imani),
--     each ranking 12-20 restaurants from their own tastes, some with notes.
--     Sign-in: <name>@demo.citydiary.test / crumbtrail-demo
--   * Alex and Sam get 8 more spots each, below their existing lists, so their
--     current order (and the seed's compare example) is unchanged.
--   * 10 memory places (parks, landmarks) and 27 memories over the past year.
--
-- Run after seed.sql and seed_popular_restaurants.sql.

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'maya@demo.citydiary.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Maya"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'jordan@demo.citydiary.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Jordan"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'priya@demo.citydiary.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Priya"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'diego@demo.citydiary.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Diego"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'kenji@demo.citydiary.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Kenji"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'nora@demo.citydiary.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Nora"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'theo@demo.citydiary.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Theo"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 'imani@demo.citydiary.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Imani"}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values
  ('11111111-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', '{"sub":"11111111-0000-4000-8000-000000000001","email":"maya@demo.citydiary.test","email_verified":true}', 'email', now(), now(), now()),
  ('11111111-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000002', '{"sub":"11111111-0000-4000-8000-000000000002","email":"jordan@demo.citydiary.test","email_verified":true}', 'email', now(), now(), now()),
  ('11111111-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000003', '{"sub":"11111111-0000-4000-8000-000000000003","email":"priya@demo.citydiary.test","email_verified":true}', 'email', now(), now(), now()),
  ('11111111-0000-4000-8000-000000000004', '11111111-0000-4000-8000-000000000004', '{"sub":"11111111-0000-4000-8000-000000000004","email":"diego@demo.citydiary.test","email_verified":true}', 'email', now(), now(), now()),
  ('11111111-0000-4000-8000-000000000005', '11111111-0000-4000-8000-000000000005', '{"sub":"11111111-0000-4000-8000-000000000005","email":"kenji@demo.citydiary.test","email_verified":true}', 'email', now(), now(), now()),
  ('11111111-0000-4000-8000-000000000006', '11111111-0000-4000-8000-000000000006', '{"sub":"11111111-0000-4000-8000-000000000006","email":"nora@demo.citydiary.test","email_verified":true}', 'email', now(), now(), now()),
  ('11111111-0000-4000-8000-000000000007', '11111111-0000-4000-8000-000000000007', '{"sub":"11111111-0000-4000-8000-000000000007","email":"theo@demo.citydiary.test","email_verified":true}', 'email', now(), now(), now()),
  ('11111111-0000-4000-8000-000000000008', '11111111-0000-4000-8000-000000000008', '{"sub":"11111111-0000-4000-8000-000000000008","email":"imani@demo.citydiary.test","email_verified":true}', 'email', now(), now(), now())
on conflict (provider_id, provider) do nothing;

insert into public.profiles (id, display_name)
values
  ('11111111-0000-4000-8000-000000000001', 'Maya'),
  ('11111111-0000-4000-8000-000000000002', 'Jordan'),
  ('11111111-0000-4000-8000-000000000003', 'Priya'),
  ('11111111-0000-4000-8000-000000000004', 'Diego'),
  ('11111111-0000-4000-8000-000000000005', 'Kenji'),
  ('11111111-0000-4000-8000-000000000006', 'Nora'),
  ('11111111-0000-4000-8000-000000000007', 'Theo'),
  ('11111111-0000-4000-8000-000000000008', 'Imani')
on conflict (id) do update set display_name = excluded.display_name;

insert into public.rankings (user_id, place_id, score, note)
values
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000030', 16, null),
  ('11111111-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000002', 15, null),
  ('11111111-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000007', 14, 'Grandma slice, extra basil.'),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000008', 13, null),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000029', 12, 'Book two weeks out. Worth it.'),
  ('11111111-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 11, null),
  ('11111111-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000008', 10, 'The plain slice is the move.'),
  ('11111111-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000004', 9, null),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000032', 8, null),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000028', 7, null),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000013', 6, null),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000012', 5, null),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000026', 4, 'Late-night slice after a show.'),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000025', 3, null),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000027', 2, 'Worth the wait, crust was perfect.'),
  ('11111111-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000002', 1, 'Get the spicy rigatoni.'),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000006', 16, null),
  ('11111111-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001', 15, null),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000020', 14, 'Old-school room, great martini.'),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000004', 13, 'Cozy, perfect on a cold night.'),
  ('11111111-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000003', 12, null),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000008', 11, null),
  ('11111111-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000007', 10, null),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000012', 9, 'The plain slice is the move.'),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000015', 8, null),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000018', 7, null),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000002', 6, null),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000030', 5, null),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000010', 4, 'Fries are the real star.'),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000023', 3, 'Pastrami on rye, extra mustard.'),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000025', 2, null),
  ('11111111-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000022', 1, null),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000015', 14, 'Soup dumplings first, always.'),
  ('11111111-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000006', 13, 'Spicy enough to make me cry, happily.'),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000033', 12, null),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000016', 11, null),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000014', 10, null),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000021', 9, null),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000030', 8, null),
  ('11111111-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000001', 7, 'Everything bagel with scallion cream cheese.'),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000034', 6, null),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000002', 5, 'Sat at the bar, best night of the month.'),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000008', 4, 'Sat at the bar, best night of the month.'),
  ('11111111-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000009', 3, null),
  ('11111111-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000002', 2, null),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000005', 1, null),
  ('11111111-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000005', 13, null),
  ('11111111-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000030', 12, null),
  ('11111111-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000012', 11, 'Grandma slice, extra basil.'),
  ('11111111-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000008', 10, null),
  ('11111111-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000015', 9, null),
  ('11111111-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000023', 8, null),
  ('11111111-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000004', 7, null),
  ('11111111-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000026', 6, null),
  ('11111111-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000010', 5, 'Cheap, fast, exactly right.'),
  ('11111111-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000002', 4, null),
  ('11111111-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000008', 3, 'Late-night slice after a show.'),
  ('11111111-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000001', 2, 'Everything bagel with scallion cream cheese.'),
  ('11111111-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000002', 1, null),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000014', 14, 'Spicy enough to make me cry, happily.'),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000016', 13, null),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000033', 12, null),
  ('11111111-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000006', 11, null),
  ('11111111-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000002', 10, null),
  ('11111111-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000001', 9, null),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000015', 8, 'Went twice in one week.'),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000021', 7, null),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000017', 6, 'Went twice in one week.'),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000001', 5, 'Steak frites at the bar.'),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000002', 4, null),
  ('11111111-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000007', 3, null),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000011', 2, null),
  ('11111111-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000034', 1, 'Soup dumplings first, always.'),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000002', 20, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000029', 19, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000003', 18, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000001', 17, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000008', 16, 'Cacio e pepe was unreal.'),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000009', 15, null),
  ('11111111-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000002', 14, 'The plain slice is the move.'),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000004', 13, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000030', 12, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000014', 11, null),
  ('11111111-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000003', 10, 'Porterhouse for two, no regrets.'),
  ('11111111-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000006', 9, null),
  ('11111111-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000005', 8, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000023', 7, null),
  ('11111111-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000001', 6, null),
  ('11111111-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000004', 5, 'Sunday morning ritual.'),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000006', 4, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000020', 3, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000027', 2, null),
  ('11111111-0000-4000-8000-000000000006', 'eeeeeeee-0000-4000-8000-000000000025', 1, 'Cookies still warm.'),
  ('11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000023', 13, null),
  ('11111111-0000-4000-8000-000000000007', 'cccccccc-0000-4000-8000-000000000001', 12, 'Everything bagel with scallion cream cheese.'),
  ('11111111-0000-4000-8000-000000000007', 'cccccccc-0000-4000-8000-000000000004', 11, null),
  ('11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000025', 10, 'Pastrami on rye, extra mustard.'),
  ('11111111-0000-4000-8000-000000000007', 'cccccccc-0000-4000-8000-000000000002', 9, null),
  ('11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000031', 8, 'Sunday morning ritual.'),
  ('11111111-0000-4000-8000-000000000007', 'cccccccc-0000-4000-8000-000000000007', 7, null),
  ('11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000015', 6, null),
  ('11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000012', 5, null),
  ('11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000030', 4, null),
  ('11111111-0000-4000-8000-000000000007', 'cccccccc-0000-4000-8000-000000000008', 3, null),
  ('11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000028', 2, null),
  ('11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000032', 1, null),
  ('11111111-0000-4000-8000-000000000008', 'cccccccc-0000-4000-8000-000000000010', 14, null),
  ('11111111-0000-4000-8000-000000000008', 'cccccccc-0000-4000-8000-000000000002', 13, 'Grandma slice, extra basil.'),
  ('11111111-0000-4000-8000-000000000008', 'cccccccc-0000-4000-8000-000000000006', 12, 'Hand-pulled noodles, so good.'),
  ('11111111-0000-4000-8000-000000000008', 'eeeeeeee-0000-4000-8000-000000000029', 11, 'Cacio e pepe was unreal.'),
  ('11111111-0000-4000-8000-000000000008', 'eeeeeeee-0000-4000-8000-000000000002', 10, null),
  ('11111111-0000-4000-8000-000000000008', 'eeeeeeee-0000-4000-8000-000000000008', 9, 'Cacio e pepe was unreal.'),
  ('11111111-0000-4000-8000-000000000008', 'eeeeeeee-0000-4000-8000-000000000012', 8, null),
  ('11111111-0000-4000-8000-000000000008', 'cccccccc-0000-4000-8000-000000000003', 7, 'Old-school room, great martini.'),
  ('11111111-0000-4000-8000-000000000008', 'eeeeeeee-0000-4000-8000-000000000001', 6, 'Bread basket alone is worth it.'),
  ('11111111-0000-4000-8000-000000000008', 'cccccccc-0000-4000-8000-000000000001', 5, null),
  ('11111111-0000-4000-8000-000000000008', 'eeeeeeee-0000-4000-8000-000000000018', 4, 'Burger at the bar is a secret hit.'),
  ('11111111-0000-4000-8000-000000000008', 'cccccccc-0000-4000-8000-000000000004', 3, null),
  ('11111111-0000-4000-8000-000000000008', 'cccccccc-0000-4000-8000-000000000008', 2, null),
  ('11111111-0000-4000-8000-000000000008', 'eeeeeeee-0000-4000-8000-000000000030', 1, null)
on conflict (user_id, place_id) do nothing;

insert into public.rankings (user_id, place_id, score, note)
select 'aaaaaaaa-0000-4000-8000-000000000001'::uuid, v.place_id::uuid, (select min(score) from public.rankings where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') - v.k, v.note
from (values
  ('eeeeeeee-0000-4000-8000-000000000014', 1, null::text),
  ('eeeeeeee-0000-4000-8000-000000000025', 2, null::text),
  ('eeeeeeee-0000-4000-8000-000000000002', 3, null::text),
  ('eeeeeeee-0000-4000-8000-000000000023', 4, null::text),
  ('eeeeeeee-0000-4000-8000-000000000024', 5, 'Pastrami on rye, extra mustard.'),
  ('eeeeeeee-0000-4000-8000-000000000033', 6, 'Went twice in one week.'),
  ('eeeeeeee-0000-4000-8000-000000000021', 7, 'Soup dumplings first, always.'),
  ('eeeeeeee-0000-4000-8000-000000000031', 8, null::text)
) as v(place_id, k, note)
where not exists (select 1 from public.rankings r where r.user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and r.place_id = v.place_id::uuid);

insert into public.rankings (user_id, place_id, score, note)
select 'bbbbbbbb-0000-4000-8000-000000000002'::uuid, v.place_id::uuid, (select min(score) from public.rankings where user_id = 'bbbbbbbb-0000-4000-8000-000000000002') - v.k, v.note
from (values
  ('eeeeeeee-0000-4000-8000-000000000030', 1, 'Late-night slice after a show.'),
  ('eeeeeeee-0000-4000-8000-000000000012', 2, 'Worth the wait, crust was perfect.'),
  ('eeeeeeee-0000-4000-8000-000000000003', 3, 'Steak frites at the bar.'),
  ('eeeeeeee-0000-4000-8000-000000000028', 4, null::text),
  ('eeeeeeee-0000-4000-8000-000000000023', 5, null::text),
  ('eeeeeeee-0000-4000-8000-000000000032', 6, null::text),
  ('eeeeeeee-0000-4000-8000-000000000020', 7, null::text),
  ('eeeeeeee-0000-4000-8000-000000000027', 8, 'Grandma slice, extra basil.')
) as v(place_id, k, note)
where not exists (select 1 from public.rankings r where r.user_id = 'bbbbbbbb-0000-4000-8000-000000000002' and r.place_id = v.place_id::uuid);

insert into public.places (id, kind, name, neighborhood, lat, lng)
values
  ('22222222-0000-4000-8000-000000000001', 'place', 'Washington Square Park', 'Greenwich Village', 40.73116, -73.99708),
  ('22222222-0000-4000-8000-000000000002', 'place', 'The High Line', 'Chelsea', 40.74798, -74.00477),
  ('22222222-0000-4000-8000-000000000003', 'place', 'Domino Park', 'Williamsburg', 40.71431, -73.96877),
  ('22222222-0000-4000-8000-000000000004', 'place', 'Grand Central Terminal', 'Midtown', 40.75272, -73.97723),
  ('22222222-0000-4000-8000-000000000005', 'place', 'The Met', 'Upper East Side', 40.77939, -73.96354),
  ('22222222-0000-4000-8000-000000000006', 'place', 'Coney Island Boardwalk', 'Coney Island', 40.57434, -73.9788),
  ('22222222-0000-4000-8000-000000000007', 'place', 'Prospect Park', 'Park Slope', 40.6656, -73.97186),
  ('22222222-0000-4000-8000-000000000008', 'place', 'Little Island', 'Meatpacking District', 40.7421, -74.0102),
  ('22222222-0000-4000-8000-000000000009', 'place', 'Bryant Park', 'Midtown', 40.75364, -73.98396),
  ('22222222-0000-4000-8000-000000000010', 'place', 'Top of the Rock', 'Midtown', 40.75905, -73.97933)
on conflict (id) do nothing;

insert into public.memories (id, user_id, place_id, body, created_at)
values
  ('33333333-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000008', '22222222-0000-4000-8000-000000000001', 'Jazz band under the arch on a Sunday.', now() - interval '262 days'),
  ('33333333-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001', 'First warm day of spring, everyone was out.', now() - interval '269 days'),
  ('33333333-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'Watched the chess hustlers for an hour.', now() - interval '21 days'),
  ('33333333-0000-4000-8000-000000000004', '11111111-0000-4000-8000-000000000008', '22222222-0000-4000-8000-000000000002', 'Sunset walk from Gansevoort to Hudson Yards.', now() - interval '349 days'),
  ('33333333-0000-4000-8000-000000000005', '11111111-0000-4000-8000-000000000005', '22222222-0000-4000-8000-000000000002', 'Saw a new art piece every few blocks.', now() - interval '78 days'),
  ('33333333-0000-4000-8000-000000000006', '11111111-0000-4000-8000-000000000008', '22222222-0000-4000-8000-000000000003', 'Tacos on the waterfront, skyline glowing.', now() - interval '356 days'),
  ('33333333-0000-4000-8000-000000000007', '11111111-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000003', 'Picnic with the whole crew.', now() - interval '215 days'),
  ('33333333-0000-4000-8000-000000000008', '11111111-0000-4000-8000-000000000005', '22222222-0000-4000-8000-000000000004', 'Whispering gallery actually works.', now() - interval '279 days'),
  ('33333333-0000-4000-8000-000000000009', '11111111-0000-4000-8000-000000000006', '22222222-0000-4000-8000-000000000004', 'Looked up at the ceiling and missed my train.', now() - interval '305 days'),
  ('33333333-0000-4000-8000-000000000010', '11111111-0000-4000-8000-000000000006', '22222222-0000-4000-8000-000000000005', 'Temple of Dendur at golden hour.', now() - interval '229 days'),
  ('33333333-0000-4000-8000-000000000011', '11111111-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000005', 'Rooftop drinks after the exhibit.', now() - interval '275 days'),
  ('33333333-0000-4000-8000-000000000012', '11111111-0000-4000-8000-000000000004', '22222222-0000-4000-8000-000000000006', 'Rode the Cyclone, screamed the whole time.', now() - interval '69 days'),
  ('33333333-0000-4000-8000-000000000013', '11111111-0000-4000-8000-000000000006', '22222222-0000-4000-8000-000000000006', 'Fourth of July fireworks from the beach.', now() - interval '96 days'),
  ('33333333-0000-4000-8000-000000000014', '11111111-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000007', 'Long Meadow picnic, perfect weather.', now() - interval '239 days'),
  ('33333333-0000-4000-8000-000000000015', '11111111-0000-4000-8000-000000000007', '22222222-0000-4000-8000-000000000007', 'Saturday morning run around the loop.', now() - interval '333 days'),
  ('33333333-0000-4000-8000-000000000016', '11111111-0000-4000-8000-000000000008', '22222222-0000-4000-8000-000000000008', 'Free show at the amphitheater.', now() - interval '269 days'),
  ('33333333-0000-4000-8000-000000000017', '11111111-0000-4000-8000-000000000008', '22222222-0000-4000-8000-000000000008', 'Best view of the Hudson at dusk.', now() - interval '51 days'),
  ('33333333-0000-4000-8000-000000000018', '11111111-0000-4000-8000-000000000006', '22222222-0000-4000-8000-000000000009', 'Ice skating with hot chocolate after.', now() - interval '274 days'),
  ('33333333-0000-4000-8000-000000000019', 'bbbbbbbb-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000009', 'Outdoor movie night on the lawn.', now() - interval '345 days'),
  ('33333333-0000-4000-8000-000000000020', '11111111-0000-4000-8000-000000000008', '22222222-0000-4000-8000-000000000010', 'Whole city lit up below us.', now() - interval '30 days'),
  ('33333333-0000-4000-8000-000000000021', '11111111-0000-4000-8000-000000000005', '22222222-0000-4000-8000-000000000010', 'Proposed here. The answer was yes.', now() - interval '189 days'),
  ('33333333-0000-4000-8000-000000000022', '11111111-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000001', 'Everything bagel with scallion cream cheese.', now() - interval '356 days'),
  ('33333333-0000-4000-8000-000000000023', '11111111-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000002', 'Late-night slice after a show.', now() - interval '83 days'),
  ('33333333-0000-4000-8000-000000000024', '11111111-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000005', 'Fresh tortillas made all the difference.', now() - interval '265 days'),
  ('33333333-0000-4000-8000-000000000025', '11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000002', 'Book two weeks out. Worth it.', now() - interval '318 days'),
  ('33333333-0000-4000-8000-000000000026', '11111111-0000-4000-8000-000000000008', 'eeeeeeee-0000-4000-8000-000000000008', 'Get the spicy rigatoni.', now() - interval '59 days'),
  ('33333333-0000-4000-8000-000000000027', '11111111-0000-4000-8000-000000000007', 'eeeeeeee-0000-4000-8000-000000000030', 'Worth the wait, crust was perfect.', now() - interval '120 days')
on conflict (id) do nothing;
