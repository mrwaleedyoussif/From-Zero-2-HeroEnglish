-- The Owner's Placement Test Bank 4000 replaces the first bank: 11 levels (PA1 = Pre-A1 … C2),
-- questions written for an age group (Y young learners 6–11, T teens 12–17, A adults), new ids
-- (PB-GR-B1-T-0001, texts PB-RET-…, recordings PB-LIT-…). The old questions stay (archived)
-- for the answer review of old results.
alter table public.placement_bank_items drop constraint placement_bank_items_id_check;
alter table public.placement_bank_items add constraint placement_bank_items_id_check
  check (id ~ '^([A-C][12]P?-[A-Z]{2}-[0-9]{4}|PB-(GR|VO|RE|LI)-[A-Z0-9]+-[YTA]-[0-9]{4})$');
alter table public.placement_bank_items drop constraint placement_bank_items_level_check;
alter table public.placement_bank_items add constraint placement_bank_items_level_check
  check (level in ('PA1','A1','A1P','A2','A2P','B1','B1P','B2','B2P','C1','C2'));
alter table public.placement_bank_items
  add column age text check (age in ('Y', 'T', 'A'));

alter table public.placement_bank_sets drop constraint placement_bank_sets_id_check;
alter table public.placement_bank_sets add constraint placement_bank_sets_id_check
  check (id ~ '^([A-C][12]P?-(RT|AS)-[0-9]{2}|PB-(RET|LIT)-[A-Z0-9]+-[YTA]-[0-9]{3})$');

-- Whose questions a sitting asks.
alter table public.free_placement_attempts
  add column age text not null default 'A' check (age in ('Y', 'T', 'A'));
