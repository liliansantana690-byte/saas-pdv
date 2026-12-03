"use client";
import { useState } from "react";
import { Search, ScanBarcode, LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { TenantBrandMark, useTenantBranding } from "./TenantBranding";

type Linha = {
  venda_id: string; numero_cupom: number; data_hora: string; canal: string; matricula: string;
  status: string; forma_pagamento: string; total_venda: number; cpf: string | null;
  produto_nome: string; cor: string; tamanho: string; sku: string; codigo_barras: string | null;
  quantidade: number; preco_unitario: number; subtotal: number;
};

const brl = (n: number) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const cpfFmt = (c: string | null) => (c ? c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : "—");
const field = "w-full rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:brightness-110 disabled:opacity-40";
const panel = "rounded-2xl border border-slate-800/80 bg-slate-900/90 shadow-2xl backdrop-blur-md";

export default function PortalVendas() {
  const { brand } = useTenantBranding();
  const [op, setOp] = useState<{ id: string; nome: string; chapa: string; cargo: string } | null>(null);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [aba, setAba] = useState<"busca" | "bipar">("busca");
  const [filtro, setFiltro] = useState({ ini: "", fim: "", produto: "", codigo: "", cpf: "", cupom: "" });
  const [linhas, setLinhas] = useState<Linha[] | null>(null);

  async function entrar(form: FormData) {
    setErro(""); setBusy(true);
    const storeCode = String(form.get("storeCode") || "").trim().toUpperCase();
    const matricula = String(form.get("matricula") || "").trim();
    const senha = String(form.get("senha") || "");
    const { data, error } = await supabase.rpc("login_chapa", { p_codigo_acesso: storeCode, p_chapa: matricula, p_pin: senha });
    if (error || !data?.length) { setBusy(false); setErro("Código da loja, matrícula ou senha inválidos."); return; }
    const u = data[0];
    if (!["lider", "supervisor", "gerente"].includes(u.cargo)) { setBusy(false); setErro("Este portal é só para liderança."); return; }
    const { error: authErr } = await supabase.auth.signInWithPassword({ email: u.auth_email, password: u.auth_senha });
    setBusy(false);
    if (authErr) { setErro("Não foi possível entrar. Tente de novo."); return; }
    setOp({ id: u.id, nome: u.nome, chapa: matricula, cargo: u.cargo });
  }

  async function buscar(codigoSo?: string) {
    setErro(""); setBusy(true);
    const args = codigoSo !== undefined
      ? { p_data_ini: null, p_data_fim: null, p_produto: null, p_codigo: codigoSo || null, p_cpf: null, p_cupom: null, p_limite: 50 }
      : { p_data_ini: filtro.ini || null, p_data_fim: filtro.fim || null, p_produto: filtro.produto || null, p_codigo: filtro.codigo || null,
          p_cpf: filtro.cpf.replace(/\D/g, "") || null, p_cupom: filtro.cupom ? Number(filtro.cupom) : null, p_limite: 200 };
    const { data, error } = await supabase.rpc("portal_buscar_vendas", args);
    setBusy(false);
    if (error) { setErro(error.message); setLinhas(null); return; }
    setLinhas((data as Linha[]) || []);
  }

  async function sair() { await supabase.auth.signOut(); setOp(null); setLinhas(null); }

  if (!op) return (
    <main className="grid min-h-screen place-items-center bg-slate-950 p-4 text-slate-100">
      <form action={entrar} className={`${panel} w-full max-w-sm space-y-4 p-6`}>
        <TenantBrandMark />
        <div><h1 className="text-xl font-semibold">Portal de vendas</h1><p className="text-sm text-slate-400">Entre com a matrícula e a senha da liderança.</p></div>
        <label className="block space-y-1.5 text-sm text-slate-300">Código da loja<input name="storeCode" required maxLength={12} autoCapitalize="characters" className={field} /></label>
        <label className="block space-y-1.5 text-sm text-slate-300">Matrícula<input name="matricula" required className={field} /></label>
        <label className="block space-y-1.5 text-sm text-slate-300">Senha de 6 dígitos<input name="senha" type="password" inputMode="numeric" pattern="[0-9]{6}" required className={field} /></label>
        <button disabled={busy} className={`${primary} w-full`}>{busy ? "Entrando…" : "Entrar"}</button>
        {erro && <p className="text-sm text-red-400">{erro}</p>}
      </form>
    </main>
  );

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-800/80 bg-slate-900/90 px-4 py-3 backdrop-blur-md lg:px-6">
        <TenantBrandMark compact />
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold">{brand.nome_fantasia}</h1>
          <p className="truncate text-xs text-slate-400">{op.nome} · matrícula {op.chapa}</p>
        </div>
        <nav className="ml-auto flex gap-2">
          <button onClick={() => setAba("busca")} className={`rounded-lg px-3 py-2 text-sm ${aba === "busca" ? "bg-indigo-600 text-white" : "border border-slate-800 text-slate-300"}`}><Search className="mr-1 inline size-4" />Buscar</button>
          <button onClick={() => setAba("bipar")} className={`rounded-lg px-3 py-2 text-sm ${aba === "bipar" ? "bg-indigo-600 text-white" : "border border-slate-800 text-slate-300"}`}><ScanBarcode className="mr-1 inline size-4" />Bipar</button>
          <button onClick={sair} className="rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-300"><LogOut className="inline size-4" /></button>
        </nav>
      </header>

      <section className="space-y-4 p-4 lg:p-6">
        {aba === "busca" && (
          <div className={`${panel} grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6`}>
            <input type="date" value={filtro.ini} onChange={e => setFiltro({ ...filtro, ini: e.target.value })} className={field} aria-label="Data inicial" />
            <input type="date" value={filtro.fim} onChange={e => setFiltro({ ...filtro, fim: e.target.value })} className={field} aria-label="Data final" />
            <input value={filtro.produto} onChange={e => setFiltro({ ...filtro, produto: e.target.value })} placeholder="Produto" className={field} />
            <input value={filtro.codigo} onChange={e => setFiltro({ ...filtro, codigo: e.target.value })} placeholder="Código ou SKU" className={field} />
            <input value={filtro.cpf} onChange={e => setFiltro({ ...filtro, cpf: e.target.value })} placeholder="CPF do cliente" inputMode="numeric" className={field} />
            <div className="flex gap-2">
              <input value={filtro.cupom} onChange={e => setFiltro({ ...filtro, cupom: e.target.value })} placeholder="Cupom" inputMode="numeric" className={field} />
              <button onClick={() => buscar()} disabled={busy} className={primary}>Buscar</button>
            </div>
          </div>
        )}
        {aba === "bipar" && (
          <div className={`${panel} space-y-3 p-4`}>
            <p className="text-sm text-slate-400">Bipe a etiqueta. A tela mostra as últimas vendas desse produto, para a troca.</p>
            <input autoFocus placeholder="Bipe o código de barras" className={`${field} text-lg`}
              onKeyDown={e => { if (e.key === "Enter") { const v = (e.target as HTMLInputElement).value.trim(); (e.target as HTMLInputElement).value = ""; if (v) void buscar(v); } }} />
          </div>
        )}

        {erro && <p className="text-sm text-red-400">{erro}</p>}

        {linhas && linhas.length === 0 && <p className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-slate-400">Nenhuma venda encontrada.</p>}

        {linhas && linhas.length > 0 && (
          <div className={`${panel} overflow-x-auto`}>
            <table className="w-full min-w-[900px] text-sm">
              <thead className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-400">
                <tr><th className="p-3">Data</th><th className="p-3">Cupom</th><th className="p-3">Produto</th><th className="p-3">SKU / código</th><th className="p-3 text-right">Qtd</th><th className="p-3 text-right">Valor</th><th className="p-3">CPF</th><th className="p-3">Canal</th><th className="p-3">Matrícula</th><th className="p-3">Status</th></tr>
              </thead>
              <tbody>
                {linhas.map((l, i) => (
                  <tr key={i} className="border-b border-slate-800/60">
                    <td className="p-3 whitespace-nowrap">{new Date(l.data_hora).toLocaleString("pt-BR")}</td>
                    <td className="p-3 font-mono">{String(l.numero_cupom).padStart(6, "0")}</td>
                    <td className="p-3">{l.produto_nome} <span className="text-slate-400">· {l.cor} · {l.tamanho}</span></td>
                    <td className="p-3 text-slate-400">{l.sku}{l.codigo_barras ? ` · ${l.codigo_barras}` : ""}</td>
                    <td className="p-3 text-right tabular-nums">{l.quantidade}</td>
                    <td className="p-3 text-right tabular-nums">{brl(l.subtotal)}</td>
                    <td className="p-3 tabular-nums">{cpfFmt(l.cpf)}</td>
                    <td className="p-3">{l.canal === "celular" ? "Celular" : "Balcão"}</td>
                    <td className="p-3">{l.matricula}</td>
                    <td className="p-3">{l.status === "estornada" ? <span className="text-red-400">Estornada</span> : "Concluída"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
