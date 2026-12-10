-- seed.sql: demo data for CrumbTrail
--
-- Two demo users (Alex and Sam), 10 NYC restaurants, and a ranking list for
-- each user. They each rank 7 places and 4 overlap (Katz's, Joe's, Los Tacos
-- No. 1, Superiority Burger), in a different order.
--
-- Also two non-food places (Brooklyn Bridge, Bethesda Terrace) and a few memories.
--
-- Safe to run more than once. Runs automatically on `supabase db reset`
-- (local); for the hosted project, run it in the SQL Editor after 001_init.sql.
--
-- Demo sign-in (email + password):
--   alex@demo.crumbtrail.test / crumbtrail-demo
--   sam@demo.crumbtrail.test  / crumbtrail-demo

-- ---------------------------------------------------------------------------
-- Demo users (the on_auth_user_created trigger creates their profiles)
-- ---------------------------------------------------------------------------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'alex@demo.crumbtrail.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Alex"}', now(), now(),
   '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'sam@demo.crumbtrail.test',
   extensions.crypt('crumbtrail-demo', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Sam"}', now(), now(),
   '', '', '', '')
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001',
   '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","email":"alex@demo.crumbtrail.test","email_verified":true}',
   'email', now(), now(), now()),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002',
   '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","email":"sam@demo.crumbtrail.test","email_verified":true}',
   'email', now(), now(), now())
on conflict (provider_id, provider) do nothing;

-- In case the users already existed before the trigger did.
insert into public.profiles (id, display_name)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Alex'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Sam')
on conflict (id) do update set display_name = excluded.display_name;

-- ---------------------------------------------------------------------------
-- Places (grid_x / grid_z are generated from lat/lng)
-- ---------------------------------------------------------------------------

insert into public.places (id, created_by, name, cuisine, neighborhood, address, lat, lng)
values
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Katz''s Delicatessen', 'Deli', 'Lower East Side', '205 E Houston St, New York, NY', 40.72223, -73.98745),
  ('cccccccc-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Joe''s Pizza', 'Pizza', 'Greenwich Village', '7 Carmine St, New York, NY', 40.73055, -74.00215),
  ('cccccccc-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Peter Luger Steak House', 'Steakhouse', 'Williamsburg', '178 Broadway, Brooklyn, NY', 40.70997, -73.96227),
  ('cccccccc-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Russ & Daughters', 'Appetizing', 'Lower East Side', '179 E Houston St, New York, NY', 40.72266, -73.98824),
  ('cccccccc-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000002',
   'Los Tacos No. 1', 'Mexican', 'Chelsea', '75 9th Ave, New York, NY', 40.74246, -74.00612),
  ('cccccccc-0000-4000-8000-000000000006', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Xi''an Famous Foods', 'Chinese', 'Chinatown', '45 Bayard St, New York, NY', 40.71513, -73.99790),
  ('cccccccc-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000002',
   'Lucali', 'Pizza', 'Carroll Gardens', '575 Henry St, Brooklyn, NY', 40.68183, -74.00040),
  ('cccccccc-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000002',
   'Di Fara Pizza', 'Pizza', 'Midwood', '1424 Avenue J, Brooklyn, NY', 40.62500, -73.96150),
  ('cccccccc-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000002',
   'Superiority Burger', 'Vegetarian', 'East Village', '119 Avenue A, New York, NY', 40.72660, -73.98360),
  ('cccccccc-0000-4000-8000-000000000010', 'bbbbbbbb-0000-4000-8000-000000000002',
   'Sylvia''s', 'Soul food', 'Harlem', '328 Malcolm X Blvd, New York, NY', 40.80882, -73.94460)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Rankings (higher score = better; whole numbers leave room to insert between)
-- ---------------------------------------------------------------------------

insert into public.rankings (user_id, place_id, score)
values
  -- Alex: Katz's > Peter Luger > Joe's > Russ & Daughters > Superiority > Xi'an > Los Tacos
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 7),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003', 6),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000002', 5),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000004', 4),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000009', 3),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000006', 2),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000005', 1),
  -- Sam: Lucali > Joe's > Di Fara > Los Tacos > Sylvia's > Katz's > Superiority
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000007', 7),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000002', 6),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000008', 5),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000005', 4),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000010', 3),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001', 2),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000009', 1)
on conflict (user_id, place_id) do update set score = excluded.score;

-- ---------------------------------------------------------------------------
-- Memories (003): two non-food places and a few notes
-- ---------------------------------------------------------------------------

insert into public.places (id, created_by, kind, name, neighborhood, address, lat, lng)
values
  ('cccccccc-0000-4000-8000-000000000101', 'bbbbbbbb-0000-4000-8000-000000000002', 'place',
   'Brooklyn Bridge', 'Financial District', 'Brooklyn Bridge, New York, NY', 40.70610, -73.99690),
  ('cccccccc-0000-4000-8000-000000000102', 'aaaaaaaa-0000-4000-8000-000000000001', 'place',
   'Bethesda Terrace', 'Central Park', 'Central Park, New York, NY', 40.77400, -73.97080)
on conflict (id) do nothing;

insert into public.memories (id, user_id, place_id, body, created_at)
values
  ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000101',
   'Walked across at sunrise with Alex. Bagels on the Brooklyn side after.', now() - interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000102',
   'Saxophone player under the arcade on our first Sunday in the city.', now() - interval '12 days'),
  ('dddddddd-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001',
   'Pastrami on rye, split with Sam. Keep the ticket or they charge you.', now() - interval '5 days'),
  ('dddddddd-0000-4000-8000-000000000004', 'bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001',
   'Too crowded at noon. Go before 11.', now() - interval '3 days')
on conflict (id) do nothing;
