"use client";

import { useId, useState } from "react";
import { Checkbox, Field, Input } from "@/components/ui";
import type { AdminRecord } from "@/services/admin-service";

const areas = new Map([
  ["mesas", "Mesas"], ["comandas", "Comandas"], ["cozinha", "Cozinha"],
  ["pedidos", "Pedidos"], ["impressoes", "Impressões"], ["caixa", "Caixa"],
  ["produtos", "Produtos"], ["categorias", "Categorias"], ["paes", "Tipos de pão"],
  ["adicionais", "Adicionais"], ["pagamentos", "Pagamentos"], ["metodos_pagamento", "Formas de pagamento"],
  ["infinitepay", "InfinitePay"], ["relatorios", "Relatórios"], ["dashboard", "Painel"],
  ["loja", "Loja"], ["notificacoes", "Notificações"], ["usuarios", "Equipe"],
  ["convites", "Convites"], ["permissoes", "Permissões"], ["logs", "Auditoria"], ["outros", "Outras permissões"],
]);
const labels = new Map([
  ["producao", "Atualizar preparo"], ["entregar", "Confirmar entrega"],
  ["lancar", "Lançar pedido"], ["cancelar_pedido", "Cancelar pedido da comanda"],
  ["redefinir_senha", "Redefinir senha"],
]);

const searchable = (text: string) => text.normalize("NFD").toLocaleLowerCase("pt-BR").replace(/\p{M}/gu, "");

export function PermissionPicker({ permissions, selected, onChange, disabled }: {
  permissions: AdminRecord[];
  selected: string[];
  onChange: (code: string, checked: boolean) => void;
  disabled: boolean;
}) {
  const searchId = useId();
  const [search, setSearch] = useState("");
  const words = searchable(search.trim()).split(/\s+/).filter(Boolean);
  const matching = permissions.flatMap((permission) => {
    const code = String(permission.codigo || permission.nome);
    const [prefix, action] = code.split(".", 2);
    const area = code === "comandas.producao" || code === "comandas.entregar" ? "cozinha" : prefix;
    const description = String(permission.descricao ?? "").trim();
    const label = labels.get(action) ?? (action ? action.charAt(0).toUpperCase() + action.slice(1).replaceAll("_", " ") : code);
    const group = areas.has(area) ? area : "outros";
    const haystack = searchable([code, label, description, areas.get(group)].join(" "));
    return words.every((word) => haystack.includes(word)) ? [{ code, description, label, group }] : [];
  });

  return <div className="permission-list">
    <div className="permission-search">
      <Field label="Buscar permissão" htmlFor={searchId}>
        <Input id={searchId} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ex.: comandas ou impressão" />
      </Field>
      <small role="status">{selected.length} {selected.length === 1 ? "permissão marcada" : "permissões marcadas"}</small>
    </div>
    {!matching.length && <p>Nenhuma permissão encontrada.</p>}
    {[...areas].map(([area, title]) => {
      const items = matching.filter((permission) => permission.group === area);
      if (!items.length) return null;
      return <fieldset className="permission-group" key={area} disabled={disabled}>
        <legend>{title}</legend>
        {items.map(({ code, description, label }) => <Checkbox key={code} title={code}
          checked={selected.includes(code)} onChange={(event) => onChange(code, event.target.checked)}>
          <strong>{label}</strong>
          <small>{description || code}</small>
        </Checkbox>)}
      </fieldset>;
    })}
  </div>;
}
