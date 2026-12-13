-- =====================================================================
-- Ada Campus Stores - demo seed (LOCAL / DEMO USE ONLY)
-- Run AFTER the four migrations. Safe to run once on an empty database.
-- Demo password for every account: Password123!
-- =====================================================================

-- ------------------------------------------------------------ demo users
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values
 ('00000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-0000000000a1','authenticated','authenticated','storekeeper@ada.edu.tr', crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Selin Kaya"}',    now(), now(), '', '', '', ''),
 ('00000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-0000000000a2','authenticated','authenticated','purchasing@ada.edu.tr',  crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Mehmet Demir"}',  now(), now(), '', '', '', ''),
 ('00000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-0000000000a3','authenticated','authenticated','manager@ada.edu.tr',     crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Ayşe Yılmaz"}',  now(), now(), '', '', '', ''),
 ('00000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-0000000000a4','authenticated','authenticated','admin@ada.edu.tr',       crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Can Özdemir"}',  now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
select u.id, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', u.id::text, now(), now(), now()
  from auth.users u where u.id in
   ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-0000000000a4')
on conflict do nothing;

-- profiles were created by the auth trigger; assign roles
update public.profiles set role = 'storekeeper'        where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'purchasing_officer' where id = '00000000-0000-0000-0000-0000000000a2';
update public.profiles set role = 'manager'            where id = '00000000-0000-0000-0000-0000000000a3';
update public.profiles set role = 'admin'              where id = '00000000-0000-0000-0000-0000000000a4';

-- ------------------------------------------------------------ master data
insert into public.categories (name, description) values
 ('Stationery',          'Paper, pens, notebooks and office stationery'),
 ('Laboratory Supplies', 'Consumables for teaching and research laboratories'),
 ('Cleaning Supplies',   'Detergents, disinfectants and cleaning consumables'),
 ('Electronics',         'Computer accessories and small electronics'),
 ('Campus Merchandise',  'General campus supplies and branded items');

insert into public.suppliers (name, contact_person, email, phone, address, notes) values
 ('Anadolu Kırtasiye A.Ş.',  'Hakan Aydın',  'siparis@anadolukirtasiye.example', '+90 312 555 0101', 'Ankara, Çankaya',   'Net 30 payment terms'),
 ('LabTek Bilimsel Ltd.',    'Zeynep Şahin', 'satis@labtek.example',             '+90 212 555 0102', 'İstanbul, Kadıköy', 'Delivers within 5 working days'),
 ('TemizPlus Hijyen',        'Burak Çelik',  'info@temizplus.example',           '+90 232 555 0103', 'İzmir, Bornova',    NULL),
 ('Bilişim Dünyası',         'Elif Arslan',  'kurumsal@bilisimdunyasi.example',  '+90 216 555 0104', 'İstanbul, Ataşehir','Warranty on all devices'),
 ('Kampüs Hediyelik',        'Ozan Koç',     'merhaba@kampushediyelik.example',  '+90 312 555 0105', 'Ankara, Yenimahalle', NULL);

insert into public.locations (name, description) values
 ('Main Storage',       'Central warehouse behind the administration building'),
 ('Laboratory Storage', 'Locked storage inside the science block'),
 ('Cleaning Room',      'Facilities cleaning room, ground floor'),
 ('IT Storage',         'IT department cage'),
 ('Campus Store',       'Retail counter for students and staff');

-- 18 products (one out of stock, several low) --------------------------------
insert into public.products (sku, name, description, category_id, supplier_id, unit, minimum_stock, unit_cost)
select v.sku, v.name, v.descr, c.id, s.id, v.unit, v.min_stock, v.cost
from (values
 ('STA-001','A4 Copy Paper (500 sheets)','80 gsm white copy paper',                      'Stationery','Anadolu Kırtasiye A.Ş.','ream',  40, 145.00),
 ('STA-002','Ballpoint Pen Blue (box of 50)','Medium tip',                                'Stationery','Anadolu Kırtasiye A.Ş.','box',   10,  95.00),
 ('STA-003','Whiteboard Marker Set','Assorted colours, 4 pcs',                            'Stationery','Anadolu Kırtasiye A.Ş.','set',   20,  60.00),
 ('STA-004','Spiral Notebook A5','100 pages, ruled',                                      'Stationery','Anadolu Kırtasiye A.Ş.','pcs',   50,  22.50),
 ('LAB-001','Nitrile Gloves M (box of 100)','Powder-free examination gloves',             'Laboratory Supplies','LabTek Bilimsel Ltd.','box', 25, 180.00),
 ('LAB-002','Nitrile Gloves L (box of 100)','Powder-free examination gloves',             'Laboratory Supplies','LabTek Bilimsel Ltd.','box', 25, 180.00),
 ('LAB-003','Safety Goggles','Anti-fog laboratory goggles',                               'Laboratory Supplies','LabTek Bilimsel Ltd.','pcs', 15,  85.00),
 ('LAB-004','Pipette Tips 1000 µl (rack of 96)','Sterile',                                'Laboratory Supplies','LabTek Bilimsel Ltd.','rack',30,  70.00),
 ('LAB-005','Petri Dish 90 mm (pack of 20)','Sterile polystyrene',                        'Laboratory Supplies','LabTek Bilimsel Ltd.','pack',20,  55.00),
 ('CLN-001','Floor Cleaner 5 L','Concentrated, lemon',                                    'Cleaning Supplies','TemizPlus Hijyen','bottle',12, 120.00),
 ('CLN-002','Hand Sanitiser 500 ml','70% alcohol gel',                                    'Cleaning Supplies','TemizPlus Hijyen','bottle',30,  38.00),
 ('CLN-003','Trash Bags 100 L (roll of 10)','Heavy duty',                                 'Cleaning Supplies','TemizPlus Hijyen','roll', 40,  27.00),
 ('ELC-001','USB-C Cable 1 m','Braided, 60 W',                                            'Electronics','Bilişim Dünyası','pcs',    25,  65.00),
 ('ELC-002','Wireless Mouse','2.4 GHz optical mouse',                                     'Electronics','Bilişim Dünyası','pcs',    15, 210.00),
 ('ELC-003','HDMI Cable 2 m','4K capable',                                                'Electronics','Bilişim Dünyası','pcs',    10,  95.00),
 ('ELC-004','USB Flash Drive 64 GB','USB 3.0',                                            'Electronics','Bilişim Dünyası','pcs',    20, 130.00),
 ('MRC-001','Ada University Tote Bag','Cotton, printed logo',                             'Campus Merchandise','Kampüs Hediyelik','pcs', 30,  45.00),
 ('MRC-002','Ada University Mug','Ceramic, 350 ml',                                       'Campus Merchandise','Kampüs Hediyelik','pcs', 25,  55.00)
) as v(sku, name, descr, cat, sup, unit, min_stock, cost)
join public.categories c on c.name = v.cat
join public.suppliers  s on s.name = v.sup;

-- ------------------------------------------------------- ledger history
-- (sku, location, type, qty (signed), reason, reference, department, days_ago, user)
-- Oldest rows first so that no issue ever precedes its receipt.
create temporary table _seed_mv (
  ord serial, sku text, loc text, mtype text, qty int, reason text, ref text, dept text, days_ago int, uid uuid
);

insert into _seed_mv (sku, loc, mtype, qty, reason, ref, dept, days_ago, uid) values
 -- opening receipts (30-29 days ago)
 ('STA-001','Main Storage','RECEIPT',200,'Opening delivery','DN-1001',NULL,30,'00000000-0000-0000-0000-0000000000a1'),
 ('STA-002','Main Storage','RECEIPT', 60,'Opening delivery','DN-1001',NULL,30,'00000000-0000-0000-0000-0000000000a1'),
 ('STA-003','Main Storage','RECEIPT',100,'Opening delivery','DN-1001',NULL,30,'00000000-0000-0000-0000-0000000000a1'),
 ('STA-004','Campus Store','RECEIPT',150,'Opening delivery','DN-1002',NULL,30,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-001','Laboratory Storage','RECEIPT', 60,'Opening delivery','DN-1003',NULL,29,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-002','Laboratory Storage','RECEIPT', 70,'Opening delivery','DN-1003',NULL,29,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-003','Laboratory Storage','RECEIPT', 40,'Opening delivery','DN-1003',NULL,29,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-004','Laboratory Storage','RECEIPT',120,'Opening delivery','DN-1003',NULL,29,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-005','Laboratory Storage','RECEIPT', 45,'Opening delivery','DN-1003',NULL,29,'00000000-0000-0000-0000-0000000000a1'),
 ('CLN-001','Cleaning Room','RECEIPT', 30,'Opening delivery','DN-1004',NULL,28,'00000000-0000-0000-0000-0000000000a1'),
 ('CLN-002','Cleaning Room','RECEIPT',120,'Opening delivery','DN-1004',NULL,28,'00000000-0000-0000-0000-0000000000a1'),
 ('CLN-003','Cleaning Room','RECEIPT',130,'Opening delivery','DN-1004',NULL,28,'00000000-0000-0000-0000-0000000000a1'),
 ('ELC-001','IT Storage','RECEIPT', 90,'Opening delivery','DN-1005',NULL,27,'00000000-0000-0000-0000-0000000000a1'),
 ('ELC-002','IT Storage','RECEIPT', 40,'Opening delivery','DN-1005',NULL,27,'00000000-0000-0000-0000-0000000000a1'),
 ('ELC-003','IT Storage','RECEIPT', 25,'Opening delivery','DN-1005',NULL,27,'00000000-0000-0000-0000-0000000000a1'),
 ('ELC-004','IT Storage','RECEIPT', 60,'Opening delivery','DN-1005',NULL,27,'00000000-0000-0000-0000-0000000000a1'),
 ('MRC-001','Campus Store','RECEIPT',130,'Opening delivery','DN-1006',NULL,26,'00000000-0000-0000-0000-0000000000a1'),
 ('MRC-002','Campus Store','RECEIPT', 80,'Opening delivery','DN-1006',NULL,26,'00000000-0000-0000-0000-0000000000a1'),
 ('STA-001','Campus Store','RECEIPT', 30,'Transfer-in for shop counter','TR-0001',NULL,25,'00000000-0000-0000-0000-0000000000a1'),
 -- issues to departments
 ('STA-001','Main Storage','ISSUE',-60,'Semester printing','REQ-2001','Computer Engineering',22,'00000000-0000-0000-0000-0000000000a1'),
 ('STA-001','Main Storage','ISSUE',-70,'Exam period','REQ-2002','Faculty of Law',14,'00000000-0000-0000-0000-0000000000a1'),
 ('STA-002','Main Storage','ISSUE',-52,'Department supplies','REQ-2003','Business Administration',20,'00000000-0000-0000-0000-0000000000a1'),
 ('STA-003','Main Storage','ISSUE',-35,'Classroom refill','REQ-2004','Faculty of Education',18,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-001','Laboratory Storage','ISSUE',-30,'Chemistry lab sessions','REQ-2005','Chemistry',21,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-001','Laboratory Storage','ISSUE',-24,'Biology practicals','REQ-2006','Biology',10,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-002','Laboratory Storage','ISSUE',-28,'Chemistry lab sessions','REQ-2007','Chemistry',21,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-003','Laboratory Storage','ISSUE',-30,'New lab group','REQ-2008','Biology',16,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-004','Laboratory Storage','ISSUE',-70,'Microbiology course','REQ-2009','Biology',12,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-005','Laboratory Storage','ISSUE',-45,'Microbiology course','REQ-2010','Biology',12,'00000000-0000-0000-0000-0000000000a1'),
 ('CLN-001','Cleaning Room','ISSUE',-20,'Monthly cleaning','REQ-2011','Facilities',15,'00000000-0000-0000-0000-0000000000a1'),
 ('CLN-002','Cleaning Room','ISSUE',-55,'Dormitory restock','REQ-2012','Student Affairs',9,'00000000-0000-0000-0000-0000000000a1'),
 ('CLN-003','Cleaning Room','ISSUE',-70,'Campus-wide','REQ-2013','Facilities',8,'00000000-0000-0000-0000-0000000000a1'),
 ('ELC-001','IT Storage','ISSUE',-50,'New computer lab','REQ-2014','Computer Engineering',13,'00000000-0000-0000-0000-0000000000a1'),
 ('ELC-002','IT Storage','ISSUE',-30,'Lab replacement','REQ-2015','Computer Engineering',13,'00000000-0000-0000-0000-0000000000a1'),
 ('ELC-004','IT Storage','ISSUE',-55,'Conference giveaway','REQ-2016','International Office',7,'00000000-0000-0000-0000-0000000000a1'),
 ('MRC-001','Campus Store','ISSUE',-75,'Open day','REQ-2017','Communications Office',11,'00000000-0000-0000-0000-0000000000a1'),
 ('MRC-002','Campus Store','ISSUE',-80,'Open day and sales','REQ-2018','Communications Office',6,'00000000-0000-0000-0000-0000000000a1'),
 -- returns
 ('STA-001','Main Storage','RETURN',5,'Unused ream returned','RET-3001','Faculty of Law',12,'00000000-0000-0000-0000-0000000000a1'),
 ('LAB-001','Laboratory Storage','RETURN',2,'Unopened boxes returned','RET-3002','Biology',9,'00000000-0000-0000-0000-0000000000a1'),
 ('ELC-002','IT Storage','RETURN',2,'Faulty devices swapped back','RET-3003','Computer Engineering',5,'00000000-0000-0000-0000-0000000000a1'),
 -- adjustments (stock count corrections)
 ('LAB-001','Laboratory Storage','ADJUSTMENT',-5,'Physical count: system 14, shelf 9','CNT-4001',NULL,4,'00000000-0000-0000-0000-0000000000a1'),
 ('CLN-002','Cleaning Room','ADJUSTMENT',-1,'Damaged bottle written off','CNT-4002',NULL,3,'00000000-0000-0000-0000-0000000000a1'),
 ('STA-004','Campus Store','ADJUSTMENT',3,'Found during count','CNT-4003',NULL,2,'00000000-0000-0000-0000-0000000000a1'),
 -- recent activity
 ('STA-003','Main Storage','ISSUE',-30,'Midterm exams','REQ-2019','Faculty of Education',2,'00000000-0000-0000-0000-0000000000a1'),
 ('CLN-001','Cleaning Room','RECEIPT',10,'Small top-up delivery','DN-1010',NULL,1,'00000000-0000-0000-0000-0000000000a1');

insert into public.stock_movements (product_id, location_id, user_id, movement_type, signed_quantity, reason, reference, department, created_at)
select p.id, l.id, t.uid, t.mtype, t.qty, t.reason, t.ref, t.dept,
       now() - make_interval(days => t.days_ago, hours => (t.ord % 7))
  from _seed_mv t
  join public.products  p on p.sku  = t.sku
  join public.locations l on l.name = t.loc
 order by t.days_ago desc, t.ord;

-- one adjustment already reviewed by the manager
insert into public.adjustment_reviews (movement_id, reviewer_id, status, note)
select m.id, '00000000-0000-0000-0000-0000000000a3', 'APPROVED', 'Confirmed after recount.'
  from public.stock_movements m where m.reference = 'CNT-4001';

-- ------------------------------------------------------- purchase orders
-- PO-2026-0001 RECEIVED (fully delivered in one go)
-- PO-2026-0002 PARTIALLY_RECEIVED (gloves: 100 ordered, 40 + 35 received, 25 open)
-- PO-2026-0003 SENT, PO-2026-0004 DRAFT, PO-2026-0005 CANCELLED
insert into public.purchase_orders (po_number, supplier_id, status, order_date, expected_delivery_date, notes, created_by, sent_at, created_at)
select v.po, s.id, v.status, current_date - v.age, current_date - v.age + 7, v.notes, '00000000-0000-0000-0000-0000000000a2',
       case when v.status <> 'DRAFT' then now() - make_interval(days => v.age) end,
       now() - make_interval(days => v.age)
from (values
 ('PO-2026-0001','Anadolu Kırtasiye A.Ş.','RECEIVED',        24,'Semester stationery restock'),
 ('PO-2026-0002','LabTek Bilimsel Ltd.',  'PARTIALLY_RECEIVED',15,'Gloves for the autumn lab term'),
 ('PO-2026-0003','TemizPlus Hijyen',      'SENT',              5,'Urgent sanitiser and trash bags'),
 ('PO-2026-0004','Bilişim Dünyası',       'DRAFT',             1,'USB and mouse replenishment (to be reviewed)'),
 ('PO-2026-0005','Kampüs Hediyelik',      'CANCELLED',        18,'Cancelled - budget freeze')
) as v(po, sup, status, age, notes)
join public.suppliers s on s.name = v.sup;
select setval('public.po_number_seq', 5);

insert into public.purchase_order_items (purchase_order_id, product_id, ordered_quantity, unit_cost, received_quantity)
select po.id, p.id, v.qty, v.cost, v.recv
from (values
 ('PO-2026-0001','STA-001',100,145.00,100),
 ('PO-2026-0001','STA-004',100, 22.50,100),
 ('PO-2026-0002','LAB-001',100,180.00, 75),
 ('PO-2026-0002','LAB-003', 30, 85.00,  0),
 ('PO-2026-0003','CLN-002', 60, 38.00,  0),
 ('PO-2026-0003','CLN-003', 80, 27.00,  0),
 ('PO-2026-0004','ELC-004', 40,130.00,  0),
 ('PO-2026-0004','ELC-002', 20,210.00,  0),
 ('PO-2026-0005','MRC-001', 50, 45.00,  0)
) as v(po, sku, qty, cost, recv)
join public.purchase_orders po on po.po_number = v.po
join public.products p on p.sku = v.sku;

-- receipt ledger + matching RECEIPT movements for delivered lines
create temporary table _seed_rcpt (po text, sku text, qty int, loc text, days_ago int, notes text);
insert into _seed_rcpt values
 ('PO-2026-0001','STA-001',100,'Main Storage',20,'Delivered in full'),
 ('PO-2026-0001','STA-004',100,'Campus Store',20,'Delivered in full'),
 ('PO-2026-0002','LAB-001', 40,'Laboratory Storage',11,'First delivery'),
 ('PO-2026-0002','LAB-001', 35,'Laboratory Storage', 6,'Second delivery');

do $$
declare r record; v_rcpt uuid; v_item uuid;
begin
  for r in
    select t.*, po.id as po_id, p.id as product_id, l.id as loc_id
      from _seed_rcpt t
      join public.purchase_orders po on po.po_number = t.po
      join public.products p on p.sku = t.sku
      join public.locations l on l.name = t.loc
     order by t.days_ago desc
  loop
    select id into v_item from public.purchase_order_items where purchase_order_id = r.po_id and product_id = r.product_id;
    insert into public.purchase_order_receipts (purchase_order_id, po_item_id, product_id, quantity, location_id, received_by, received_at, notes)
    values (r.po_id, v_item, r.product_id, r.qty, r.loc_id, '00000000-0000-0000-0000-0000000000a2', now() - make_interval(days => r.days_ago), r.notes)
    returning id into v_rcpt;
    insert into public.stock_movements (product_id, location_id, user_id, movement_type, signed_quantity, reason, reference, unit_cost, purchase_order_id, receipt_id, created_at)
    select r.product_id, r.loc_id, '00000000-0000-0000-0000-0000000000a2', 'RECEIPT', r.qty, r.notes, r.po,
           (select unit_cost from public.purchase_order_items where id = v_item), r.po_id, v_rcpt, now() - make_interval(days => r.days_ago);
  end loop;
end $$;

-- Drive a few products below minimum / to zero to showcase low-stock alerts:
-- ELC-003 (HDMI Cable) is issued out completely -> OUT OF STOCK
insert into public.stock_movements (product_id, location_id, user_id, movement_type, signed_quantity, reason, reference, department, created_at)
select p.id, l.id, '00000000-0000-0000-0000-0000000000a1', 'ISSUE', -25, 'Lecture hall refit', 'REQ-2020', 'Facilities', now() - interval '3 days'
  from public.products p, public.locations l where p.sku = 'ELC-003' and l.name = 'IT Storage';
drop table if exists _seed_mv; drop table if exists _seed_rcpt;
