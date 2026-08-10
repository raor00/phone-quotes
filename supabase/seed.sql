-- seed baseline for phone-quotes stabilization
-- safe to execute repeatedly in development

insert into public.stores (id, code, name)
values
  ('11111111-1111-1111-1111-111111111111', 'CENTRO', 'Sucursal Centro'),
  ('22222222-2222-2222-2222-222222222222', 'NORTE', 'Sucursal Norte')
on conflict (id) do update
set code = excluded.code,
    name = excluded.name,
    active = true;

with ranked_users as (
  select id, row_number() over (order by created_at, id) as rn
  from auth.users
  limit 3
)
insert into public.profiles (id, full_name, role, assigned_store_id)
select
  id,
  case rn
    when 1 then 'Operador Admin'
    when 2 then 'Operador Manager'
    else 'Operador Seller'
  end as full_name,
  case rn
    when 1 then 'admin'
    when 2 then 'manager'
    else 'seller'
  end as role,
  case rn
    when 3 then '11111111-1111-1111-1111-111111111111'::uuid
    else null
  end as assigned_store_id
from ranked_users
on conflict (id) do update
set full_name = excluded.full_name,
    role = excluded.role,
    assigned_store_id = excluded.assigned_store_id,
    updated_at = now();

insert into public.operator_store_access (profile_id, store_id)
select p.id, s.store_id
from public.profiles p
cross join lateral (
  values
    ('11111111-1111-1111-1111-111111111111'::uuid),
    ('22222222-2222-2222-2222-222222222222'::uuid)
) as s(store_id)
where p.role in ('admin', 'manager')
union all
select p.id, '11111111-1111-1111-1111-111111111111'::uuid
from public.profiles p
where p.role = 'seller'
on conflict do nothing;

insert into public.products (modelo, tienda, gb, precio_venta)
values
  ('iPhone 13', '11111111-1111-1111-1111-111111111111', 128, 420.00),
  ('iPhone 13', '22222222-2222-2222-2222-222222222222', 128, 430.00),
  ('iPhone 14 Pro', '11111111-1111-1111-1111-111111111111', 256, 650.00),
  ('iPhone 14 Pro', '22222222-2222-2222-2222-222222222222', 256, 670.00)
on conflict do nothing;

insert into public.quotation_rules (model, question_key, operator, match_value, deduction_type, deduction_value, priority, notes)
values
  ('*', 'bateria', 'lt', '85', 'percent', 0.05, 10, 'Descuento por batería menor a 85%'),
  ('*', 'pantalla', 'truthy', null, 'percent', 0.12, 20, 'Pantalla con daño visible'),
  ('*', 'faceIdFunciona', 'falsy', null, 'fixed', 70.00, 30, 'Face ID no funcional')
on conflict do nothing;

insert into public.quotation_image_assets (model, question_key, asset_path, active)
values
  ('*', 'modelo', '/quotation-wizard/_generic/modelo.svg', true),
  ('*', 'capacidad', '/quotation-wizard/_generic/capacidad.svg', true),
  ('*', 'bateria', '/quotation-wizard/_generic/bateria.svg', true),
  ('*', 'face_id', '/quotation-wizard/_generic/face_id.svg', true),
  ('*', 'pantalla', '/quotation-wizard/_generic/pantalla.svg', true),
  ('*', 'historial_piezas', '/quotation-wizard/_generic/historial_piezas.svg', true),
  ('*', 'pantalla_cambiada', '/quotation-wizard/_generic/pantalla_cambiada.svg', true),
  ('*', 'detalles_fisicos', '/quotation-wizard/_generic/detalles_fisicos.svg', true),
  ('*', 'caja_original', '/quotation-wizard/_generic/caja_original.svg', true)
on conflict (model, question_key) do update
set asset_path = excluded.asset_path,
    active = excluded.active,
    updated_at = now();
