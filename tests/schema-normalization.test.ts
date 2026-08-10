import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(__dirname, '..')
const migrationPath = path.join(projectRoot, 'supabase/migrations/20260420_init_schema.sql')
const seedPath = path.join(projectRoot, 'supabase/seed.sql')

function read(filePath: string): string {
  return fs.readFileSync(filePath, 'utf8')
}

describe('schema normalization contract', () => {
  it('define tablas y columnas alineadas con contratos de cotización', () => {
    const migration = read(migrationPath)

    expect(migration).toContain('create table public.stores')
    expect(migration).toContain('create table public.profiles')
    expect(migration).toContain('create table public.operator_store_access')
    expect(migration).toContain('create table public.products')
    expect(migration).toContain('create table public.quotation_rules')
    expect(migration).toContain('create table public.quotation_image_assets')
    expect(migration).toContain('create table public.quotations')

    expect(migration).toContain('imei char(15) not null check (imei ~')
    expect(migration).toContain('operator text not null check (operator in')
    expect(migration).toContain("deduction_type text not null check (deduction_type in ('percent','fixed'))")
    expect(migration).toContain('asset_path text not null check (asset_path like')
    expect(migration).toContain('create index quotations_store_created_idx')
    expect(migration).toContain('create index products_model_store_idx')
  })

  it('incluye seed reproducible para tiendas, perfiles y reglas base', () => {
    expect(fs.existsSync(seedPath)).toBe(true)

    const seed = read(seedPath)
    expect(seed).toContain('insert into public.stores')
    expect(seed).toContain('insert into public.profiles')
    expect(seed).toContain('insert into public.operator_store_access')
    expect(seed).toContain('insert into public.products')
    expect(seed).toContain('insert into public.quotation_rules')
    expect(seed).toContain('insert into public.quotation_image_assets')
  })
})
