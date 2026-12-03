-- schema-v10.sql — Portal de vendas da liderança: busca por período, produto, código, CPF e cupom.
-- Aplicar depois de schema-v9.sql. Só líder, supervisor e gerente executam; a loja vem sempre do login.

create table if not exists public.consultas_portal (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas(id),
  operador_id uuid not null references public.operadores(id),
  tipo text not null,
  detalhe jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.consultas_portal enable row level security;
revoke all on public.consultas_portal from public, anon, authenticated;

create or replace function public.portal_buscar_vendas(
  p_data_ini date default null, p_data_fim date default null,
  p_produto text default null, p_codigo text default null,
  p_cpf text default null, p_cupom bigint default null, p_limite integer default 200)
returns table (
  venda_id uuid, numero_cupom bigint, data_hora timestamptz, canal text, matricula text,
  status text, forma_pagamento text, total_venda numeric, cpf text,
  produto_nome text, cor text, tamanho text, sku text, codigo_barras text,
  quantidade integer, preco_unitario numeric, subtotal numeric)
language plpgsql stable security definer set search_path = public as $$
declare
  store uuid := current_store_id();
  me uuid := current_operator_id();
  lim integer := least(greatest(coalesce(p_limite, 200), 1), 500);
begin
  if auth.uid() is null or store is null or me is null
     or not exists (select 1 from operadores o where o.id = me and o.ativo and o.cargo in ('lider','supervisor','gerente')) then
    raise exception 'Acesso restrito à liderança.';
  end if;
  if coalesce(p_cpf, '') <> '' and p_cpf !~ '^\d{11}$' then
    raise exception 'CPF deve ter 11 números.';
  end if;
  if coalesce(p_cpf, '') <> '' then
    insert into consultas_portal (loja_id, operador_id, tipo, detalhe)
    values (store, me, 'busca_cpf', jsonb_build_object('cpf_final', right(p_cpf, 2), 'periodo', jsonb_build_array(p_data_ini, p_data_fim)));
  end if;

  return query
  select v.id, v.numero_cupom, v.created_at, v.origem, coalesce(v.chapa_snapshot, ''), v.status,
         v.forma_pagamento, v.total, (select c.cpf::text from clientes c where c.id = v.cliente_id),
         i.produto_nome, i.cor, i.tamanho, i.codigo_sku, i.codigo_barras, i.quantidade, i.preco_unitario, i.subtotal
  from vendas v
  join venda_itens i on i.venda_id = v.id
  where v.loja_id = store
    and (p_data_ini is null or (v.created_at at time zone 'America/Bahia')::date >= p_data_ini)
    and (p_data_fim is null or (v.created_at at time zone 'America/Bahia')::date <= p_data_fim)
    and (coalesce(p_produto, '') = '' or i.produto_nome ilike '%' || p_produto || '%')
    and (coalesce(p_codigo, '') = '' or i.codigo_barras = p_codigo or i.codigo_sku = p_codigo)
    and (coalesce(p_cpf, '') = '' or exists (select 1 from clientes c where c.id = v.cliente_id and c.cpf = p_cpf))
    and (p_cupom is null or v.numero_cupom = p_cupom)
  order by v.created_at desc, v.numero_cupom desc
  limit lim;
end $$;

grant execute on function public.portal_buscar_vendas(date, date, text, text, text, bigint, integer) to authenticated;
revoke execute on function public.portal_buscar_vendas(date, date, text, text, text, bigint, integer) from public, anon;
