-- Popular New York restaurants, so the map isn't empty for new users.
-- Nobody has ranked them yet: they show in "Everyone" after the ranked spots,
-- and appear in the Add search as "already on CityDiary" so anyone can rank
-- them. Coordinates from OpenStreetMap (Nominatim) for each address.
-- Safe to re-run: fixed ids, existing rows are left alone.

insert into public.places (id, kind, name, cuisine, neighborhood, address, lat, lng)
values
  ('eeeeeeee-0000-4000-8000-000000000001', 'food', 'Le Bernardin', 'French seafood', 'Midtown', '155 West 51st Street, New York, NY', 40.76139, -73.98169),
  ('eeeeeeee-0000-4000-8000-000000000002', 'food', 'Carbone', 'Italian', 'Greenwich Village', '181 Thompson Street, New York, NY', 40.72804, -74.00021),
  ('eeeeeeee-0000-4000-8000-000000000003', 'food', 'Balthazar', 'French', 'SoHo', '80 Spring Street, New York, NY', 40.72266, -73.99816),
  ('eeeeeeee-0000-4000-8000-000000000004', 'food', 'Gramercy Tavern', 'American', 'Flatiron', '42 East 20th Street, New York, NY', 40.73839, -73.98841),
  ('eeeeeeee-0000-4000-8000-000000000005', 'food', 'Eleven Madison Park', 'Vegan tasting menu', 'Flatiron', '11 Madison Avenue, New York, NY', 40.74160, -73.98719),
  ('eeeeeeee-0000-4000-8000-000000000006', 'food', 'Keens Steakhouse', 'Steakhouse', 'Midtown', '72 West 36th Street, New York, NY', 40.75077, -73.98641),
  ('eeeeeeee-0000-4000-8000-000000000007', 'food', 'Minetta Tavern', 'American', 'Greenwich Village', '113 MacDougal Street, New York, NY', 40.73005, -74.00053),
  ('eeeeeeee-0000-4000-8000-000000000008', 'food', 'Via Carota', 'Italian', 'West Village', '51 Grove Street, New York, NY', 40.73311, -74.00365),
  ('eeeeeeee-0000-4000-8000-000000000009', 'food', 'I Sodi', 'Italian', 'West Village', '105 Christopher Street, New York, NY', 40.73345, -74.00500),
  ('eeeeeeee-0000-4000-8000-000000000010', 'food', 'Corner Bistro', 'Burger joint', 'West Village', '331 West 4th Street, New York, NY', 40.73804, -74.00377),
  ('eeeeeeee-0000-4000-8000-000000000011', 'food', 'Raoul''s', 'French', 'SoHo', '180 Prince Street, New York, NY', 40.72614, -74.00217),
  ('eeeeeeee-0000-4000-8000-000000000012', 'food', 'Prince Street Pizza', 'Pizza', 'Nolita', '27 Prince Street, New York, NY', 40.72308, -73.99454),
  ('eeeeeeee-0000-4000-8000-000000000013', 'food', 'Lombardi''s', 'Pizza', 'Nolita', '32 Spring Street, New York, NY', 40.72159, -73.99561),
  ('eeeeeeee-0000-4000-8000-000000000014', 'food', 'Thai Diner', 'Thai', 'Nolita', '186 Mott Street, New York, NY', 40.72074, -73.99570),
  ('eeeeeeee-0000-4000-8000-000000000015', 'food', 'Nom Wah Tea Parlor', 'Chinese dim sum', 'Chinatown', '13 Doyers Street, New York, NY', 40.71446, -73.99820),
  ('eeeeeeee-0000-4000-8000-000000000016', 'food', 'Wo Hop', 'Chinese', 'Chinatown', '17 Mott Street, New York, NY', 40.71429, -73.99887),
  ('eeeeeeee-0000-4000-8000-000000000017', 'food', 'Kopitiam', 'Malaysian', 'Lower East Side', '151 East Broadway, New York, NY', 40.71380, -73.99090),
  ('eeeeeeee-0000-4000-8000-000000000018', 'food', 'Veselka', 'Ukrainian', 'East Village', '144 2nd Avenue, New York, NY', 40.72898, -73.98700),
  ('eeeeeeee-0000-4000-8000-000000000019', 'food', 'Mamoun''s Falafel', 'Middle Eastern', 'Greenwich Village', '119 MacDougal Street, New York, NY', 40.73032, -74.00036),
  ('eeeeeeee-0000-4000-8000-000000000020', 'food', 'Cote', 'Korean steakhouse', 'Flatiron', '16 West 22nd Street, New York, NY', 40.74105, -73.99142),
  ('eeeeeeee-0000-4000-8000-000000000021', 'food', 'Atomix', 'Korean', 'NoMad', '104 East 30th Street, New York, NY', 40.74422, -73.98285),
  ('eeeeeeee-0000-4000-8000-000000000022', 'food', 'Shake Shack', 'Burger joint', 'Madison Square Park', 'Madison Avenue and East 23rd Street, New York, NY', 40.74143, -73.98818),
  ('eeeeeeee-0000-4000-8000-000000000023', 'food', 'Levain Bakery', 'Bakery', 'Upper West Side', '167 West 74th Street, New York, NY', 40.77993, -73.98032),
  ('eeeeeeee-0000-4000-8000-000000000024', 'food', 'Barney Greengrass', 'Appetizing', 'Upper West Side', '541 Amsterdam Avenue, New York, NY', 40.78797, -73.97455),
  ('eeeeeeee-0000-4000-8000-000000000025', 'food', 'Absolute Bagels', 'Bagels', 'Upper West Side', '2788 Broadway, New York, NY', 40.80246, -73.96737),
  ('eeeeeeee-0000-4000-8000-000000000026', 'food', 'Grimaldi''s', 'Pizza', 'DUMBO', '1 Front Street, Brooklyn, NY', 40.70266, -73.99323),
  ('eeeeeeee-0000-4000-8000-000000000027', 'food', 'Juliana''s', 'Pizza', 'DUMBO', '19 Old Fulton Street, Brooklyn, NY', 40.70274, -73.99343),
  ('eeeeeeee-0000-4000-8000-000000000028', 'food', 'Roberta''s', 'Pizza', 'Bushwick', '261 Moore Street, Brooklyn, NY', 40.70501, -73.93359),
  ('eeeeeeee-0000-4000-8000-000000000029', 'food', 'Lilia', 'Italian', 'Williamsburg', '567 Union Avenue, Brooklyn, NY', 40.71762, -73.95240),
  ('eeeeeeee-0000-4000-8000-000000000030', 'food', 'L''Industrie Pizzeria', 'Pizza', 'Williamsburg', '254 South 2nd Street, Brooklyn, NY', 40.71161, -73.95783),
  ('eeeeeeee-0000-4000-8000-000000000031', 'food', 'Peter Pan Donut and Pastry Shop', 'Bakery', 'Greenpoint', '727 Manhattan Avenue, Brooklyn, NY', 40.72604, -73.95232),
  ('eeeeeeee-0000-4000-8000-000000000032', 'food', 'Totonno''s', 'Pizza', 'Coney Island', '1524 Neptune Avenue, Brooklyn, NY', 40.57879, -73.98380),
  ('eeeeeeee-0000-4000-8000-000000000033', 'food', 'Jackson Diner', 'Indian', 'Jackson Heights', '37-47 74th Street, Queens, NY', 40.74775, -73.89133),
  ('eeeeeeee-0000-4000-8000-000000000034', 'food', 'Dhamaka', 'Indian', 'Lower East Side', '119 Delancey Street, New York, NY', 40.71823, -73.98808)
on conflict (id) do nothing;
