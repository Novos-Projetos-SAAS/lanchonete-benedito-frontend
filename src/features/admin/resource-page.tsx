"use client";

import { useState } from "react";
import { useSearchTerm } from "@/lib/use-search-term";
import Link from "next/link";
import { ProductCatalogWorkspace } from "./catalog-workspace";
import { CategoryImage } from "@/components/shared/category-image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Edit3, Plus, Power, RefreshCw, RotateCcw, Search, Settings2, Trash2 } from "lucide-react";
import { adminService, type AdminRecord } from "@/services/admin-service";
import { queryKeys } from "@/lib/query-keys";
import { PRODUCT_TYPE_OPTIONS } from "@/lib/product-types";
import { formatCurrency } from "@/lib/money";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage, clearFormFieldError, toFormError, type FormErrorFeedback } from "@/lib/api-errors";
import { Badge, Button, Checkbox, ConfirmDialog, Dialog, EmptyState, ErrorState, Field, FormErrorSummary, Input, PageHeader, Pagination, ResponsiveTable, RowActions, Select, Skeleton, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { PermissionGate } from "@/components/shared/permission-gate";
import { useAuth } from "@/features/auth/auth-provider";

export interface ResourceField { name: string; label: string; type?: "text" | "number" | "money" | "url" | "textarea" | "boolean" | "select"; required?: boolean; hint?: string; options?: Array<{ value: string; label: string }>; source?: "categories" }
export interface ResourceConfig { resource: string; title: string; eyebrow: string; description: string; listPermission: string; managePermission: string; fields: ResourceField[]; primaryField?: string; guidance?: string }
type Values = Record<string, string | number | boolean | null>;

function initialValues(config: ResourceConfig): Values { return Object.fromEntries(config.fields.map((field) => [field.name, field.type === "boolean" ? config.resource === "produtos" && field.name === "disponivel_hoje" : field.type === "number" ? 0 : ""])); }
function recordValues(config: ResourceConfig, record: AdminRecord): Values { return Object.fromEntries(config.fields.map((field) => [field.name, (record[field.name] as string | number | boolean | null) ?? (field.type === "boolean" ? false : "")])); }

export function ResourcePage({ config, initialCategory = "", initialSearch = "" }: { config: ResourceConfig; initialCategory?: string; initialSearch?: string }) {
  const { toast } = useToast();
  const client = useQueryClient();
  const products = config.resource === "produtos";
  const [search, setSearch] = useState(initialSearch);
  const deferredSearch = useSearchTerm(search.trim());
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<"todos" | "ativos" | "inativos" | "arquivados">("todos");
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AdminRecord | null>(null);
  const [values, setValues] = useState<Values>(() => initialValues(config));
  const [formError, setFormError] = useState<FormErrorFeedback | null>(null);
  const categories = useQuery({
    queryKey: queryKeys.resource("categorias", { limit: 100 }),
    queryFn: async () => {
      const first = await adminService.listResource("categorias", { limit: 100 });
      const remaining = await Promise.all(Array.from({ length: Math.max(0, first.pagination.total_pages - 1) }, (_, index) => adminService.listResource("categorias", { limit: 100, page: index + 2 })));
      return { ...first, items: [...first.items, ...remaining.flatMap(result => result.items)] };
    },
    enabled: products,
  });
  const filters = {
    busca: deferredSearch,
    page,
    categoria_id: products ? categoryFilter || undefined : undefined,
    ativo: products && statusFilter !== "todos" && statusFilter !== "arquivados" ? statusFilter === "ativos" : undefined,
    arquivado: products && statusFilter === "arquivados" ? true : undefined,
  };
  const result = useQuery({ queryKey: queryKeys.resource(config.resource, filters), enabled: deferredSearch === search.trim(), queryFn: () => adminService.listResource(config.resource, filters) });
  function changeOpen(next: boolean) { setOpen(next); if (!next) { setEditing(null); setValues(initialValues(config)); setFormError(null); } }
  const save = useMutation({ mutationFn: () => {
    const body = { ...values } as Values;
    if (config.resource === "produtos" && !editing) { body.ativo = true; body.disponivel_hoje = true; }
    config.fields.filter((field) => field.type !== "boolean" && !field.required).forEach((field) => { if (body[field.name] === "") body[field.name] = null; });
    if (config.resource === "produtos" && body.ativo && body.preco_base == null) {
      throw new ApiError("Informe o preço base antes de ativar o produto.", 422, "PRODUCT_PRICE_REQUIRED", undefined, [{ path: "preco_base", message: "Informe o preço base antes de ativar o produto." }]);
    }
    return editing ? adminService.updateResource(config.resource, editing.id, body) : adminService.createResource(config.resource, body);
  }, onSuccess: async () => { toast({ tone: "success", title: editing ? "Cadastro atualizado" : "Cadastro criado" }); setOpen(false); await refresh(); }, onError: (error) => {
    const activatingProduct = error instanceof ApiError && ["PRODUCT_PRICE_REQUIRED", "ACTIVE_CATEGORY_REQUIRED"].includes(error.code);
    setFormError(toFormError(error, { fallback: "Não foi possível salvar o cadastro.", prefix: activatingProduct ? "Não foi possível ativar o produto." : undefined }));
  } });
  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["resource", config.resource] }),
      config.resource === "metodos-pagamento"
        ? client.invalidateQueries({ queryKey: queryKeys.payments })
        : client.invalidateQueries({ queryKey: queryKeys.menu }),
      client.invalidateQueries({ queryKey: ["product"] }),
    ]);
  }
  function pageBackIfLastItem() { if (page > 1 && result.data?.items.length === 1) setPage((current) => current - 1); }
  const remove = useMutation({ mutationFn: (id: string) => adminService.deleteResource(config.resource, id), onSuccess: async () => { toast({ tone: "success", title: products ? "Produto arquivado" : "Cadastro desativado" }); pageBackIfLastItem(); await refresh(); }, onError: (error) => toast({ tone: "error", title: products ? "Não foi possível arquivar" : "Não foi possível desativar", description: apiErrorMessage(error) }) });
  const deactivate = useMutation({ mutationFn: adminService.deactivateProduct, onSuccess: async () => { toast({ tone: "success", title: "Produto desativado" }); await refresh(); }, onError: (error) => toast({ tone: "error", title: "Não foi possível desativar", description: apiErrorMessage(error) }) });
  const reactivate = useMutation({ mutationFn: adminService.reactivateProduct, onSuccess: async () => { toast({ tone: "success", title: "Produto reativado", description: "Ele permanece indisponível hoje até você liberar a venda." }); await refresh(); }, onError: (error) => toast({ tone: "error", title: "Não foi possível reativar", description: apiErrorMessage(error) }) });
  const restore = useMutation({ mutationFn: adminService.restoreProduct, onSuccess: async () => { toast({ tone: "success", title: "Produto restaurado", description: "Ele voltou como inativo e indisponível." }); pageBackIfLastItem(); await refresh(); }, onError: (error) => toast({ tone: "error", title: "Não foi possível restaurar", description: apiErrorMessage(error) }) });
  function edit(record: AdminRecord) { setFormError(null); setEditing(record); setValues(recordValues(config, record)); setOpen(true); }
  const nameField = config.primaryField || "nome";
  const categoryOptions = categories.data?.items.map((category) => ({ value: category.id, label: `${String(category.nome)}${category.ativo === false ? " (inativa)" : ""}` })) || [];
  function recordActions(record: AdminRecord) { return <PermissionGate permission={config.managePermission}><RowActions label={`Ações de ${String(record[nameField] || record.id)}`} menuOnMobile={products}>{products && record.deletado_em ? <ConfirmDialog trigger={<Button variant="ghost" size="sm"><RotateCcw aria-hidden /> Restaurar</Button>} title="Restaurar produto?" description="O produto voltará inativo e indisponível, preservando ID, vínculos e histórico." confirmLabel="Restaurar" onConfirm={() => restore.mutate(record.id)} /> : <>{products && <ProductAssociations product={record} />}<Button variant="ghost" size="sm" onClick={() => edit(record)}><Edit3 aria-hidden /> Editar</Button>{products ? <>{record.ativo ? <ConfirmDialog trigger={<Button variant="ghost" size="sm"><Power aria-hidden /> Desativar</Button>} title="Desativar produto?" description="O produto sairá do cardápio, mas continuará na listagem e poderá ser reativado." confirmLabel="Desativar" onConfirm={() => deactivate.mutate(record.id)} /> : <ConfirmDialog trigger={<Button variant="ghost" size="sm"><Power aria-hidden /> Reativar</Button>} title="Reativar produto?" description="Preço e categoria serão validados. O produto permanecerá indisponível hoje." confirmLabel="Reativar" onConfirm={() => reactivate.mutate(record.id)} />}<ConfirmDialog destructive trigger={<Button variant="ghost" size="sm"><Archive aria-hidden /> Arquivar</Button>} title="Arquivar produto?" description="O cadastro sairá da operação comum, mas continuará preservado e poderá ser restaurado." confirmLabel="Arquivar" onConfirm={() => remove.mutate(record.id)} /></> : <ConfirmDialog destructive trigger={<Button variant="ghost" size="sm"><Trash2 aria-hidden /> Desativar</Button>} title="Desativar cadastro?" description="O histórico será preservado e o item deixará de aparecer onde aplicável." confirmLabel="Desativar" onConfirm={() => remove.mutate(record.id)} />}</>}</RowActions></PermissionGate>; }
  const columns = [
    { key: "name", header: "Cadastro", render: (record: AdminRecord) => <div className="table-primary"><strong className={config.resource === "categorias" ? "category-name-with-image" : undefined}>{config.resource === "categorias" && <CategoryImage name={record.nome} slug={record.slug} />}<span>{String(record[nameField] || `#${record.id}`)}</span></strong>{record.descricao && <small>{String(record.descricao)}</small>}</div> },
    ...(products ? [{ key: "category", header: "Categoria", render: (record: AdminRecord) => <span>{String(record.categoria_nome || categoryOptions.find((item) => item.value === String(record.categoria_id))?.label || "Categoria não encontrada")}</span> }] : []),
    ...(config.resource === "categorias" ? [{ key: "products", header: "Produtos", render: (record: AdminRecord) => <PermissionGate permission="produtos.listar"><Link className="button button--ghost" href={`/admin/produtos?categoria_id=${encodeURIComponent(record.id)}`}>Ver produtos</Link></PermissionGate> }] : []),
    { key: "id", header: "ID", render: (record: AdminRecord) => <span className="tabular">#{record.id}</span>, hideOnMobile: true },
    { key: "value", header: "Valor / ordem", render: (record: AdminRecord) => <div className="table-primary"><span>{resourceValue(record)}</span><small>Ordem {Number(record.ordem_exibicao ?? 0)}</small></div> },
    { key: "state", header: "Estado", render: (record: AdminRecord) => <div className="cluster cluster--compact">{record.deletado_em ? <Badge className="badge--muted">Arquivado</Badge> : <Badge className={record.ativo === false ? "badge--muted" : "badge--success"}>{record.ativo === false ? "Inativo" : "Ativo"}</Badge>}{!record.deletado_em && record.disponivel_hoje === false && <Badge className="badge--muted">Indisponível hoje</Badge>}</div> },
    { key: "actions", header: "Ações", className: "table-actions", render: recordActions },
  ];
  const editorTitle = editing ? `Editar ${String(editing[nameField] || "cadastro")}` : products ? "Novo produto" : `Novo cadastro em ${config.title}`;
  const editorFooter = <><Button variant="ghost" onClick={() => changeOpen(false)}>Cancelar</Button><Button loading={save.isPending} onClick={() => save.mutate()}>Salvar</Button></>;
  const editorFields = <div className="form-grid"><FormErrorSummary error={formError} fieldIds={Object.fromEntries(config.fields.map((field) => [field.name, `resource-${field.name}`]))} focusFirstField={false} />{config.fields.map((field) => <ResourceInput key={field.name} field={field} options={field.source === "categories" ? categoryOptions : undefined} value={values[field.name]} error={formError?.fields[field.name]} onChange={(value) => { setValues((current) => ({ ...current, [field.name]: value })); setFormError((current) => clearFormFieldError(current, field.name)); }} />)}</div>;
  if (products) return <ProductCatalogWorkspace
    categories={categories.data?.items || []} category={categoryFilter} onCategory={id => { setCategoryFilter(id); setPage(1); }}
    categoriesLoading={categories.isLoading} categoriesFailed={categories.isError} retryCategories={() => { void categories.refetch(); }}
    products={result.data?.items || []} loading={result.isLoading} fetching={result.isFetching} failed={result.isError} refresh={() => { void result.refetch(); }}
    search={search} onSearch={value => { setSearch(value); setPage(1); }} status={statusFilter} onStatus={value => { setStatusFilter(value); setPage(1); }}
    page={page} pages={result.data?.pagination.total_pages || 1} total={result.data?.pagination.total || 0} onPage={setPage}
    onEdit={edit} onCreate={() => { setEditing(null); setValues({ ...initialValues(config), ...(categoryFilter ? { categoria_id: categoryFilter } : {}) }); setFormError(null); setOpen(true); }} actions={recordActions} price={record => record.preco_base == null || record.preco_base === "" ? "Preço não informado" : resourceValue(record)} guidance={config.guidance}
    editor={{ open, selected: editing, title: editorTitle, fields: editorFields, footer: editorFooter, close: () => changeOpen(false) }}
  />;
  return <div><PageHeader eyebrow={config.eyebrow} title={config.title} description={config.description} actions={<><Button variant="ghost" onClick={() => void result.refetch()}><RefreshCw aria-hidden /> Atualizar</Button><PermissionGate permission={config.managePermission}><Button onClick={() => setOpen(true)}><Plus aria-hidden /> Novo cadastro</Button></PermissionGate></>} />{config.guidance && <div className="guidance-card"><strong>Antes de publicar</strong><p>{config.guidance}</p></div>}{products && <div className="resource-filters card" role="group" aria-label="Filtros de produtos"><Field label="Estado" htmlFor="product-status-filter"><Select id="product-status-filter" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as typeof statusFilter); setPage(1); }}><option value="todos">Todos</option><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="arquivados">Arquivados</option></Select></Field><Field label="Categoria" htmlFor="product-category-filter"><Select id="product-category-filter" value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}><option value="">Todas as categorias</option>{categoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</Select></Field></div>}<label className="search-box resource-search"><Search aria-hidden /><span className="sr-only">Buscar</span><Input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={`Buscar em ${config.title.toLocaleLowerCase("pt-BR")}`} /></label>{result.isLoading ? <div className="stack"><Skeleton className="skeleton--card" /><Skeleton className="skeleton--card" /></div> : result.isError ? <ErrorState title="Cadastros indisponíveis" description="Não foi possível consultar a API." action={<Button onClick={() => void result.refetch()}>Tentar novamente</Button>} /> : !result.data?.items.length ? <EmptyState title={products && statusFilter === "arquivados" ? "Nenhum produto arquivado" : `Nenhum cadastro em ${config.title.toLocaleLowerCase("pt-BR")}`} description={products ? "Ajuste os filtros ou cadastre um novo produto." : "Cadastre o primeiro item quando estiver pronto."} action={<PermissionGate permission={config.managePermission}><Button onClick={() => setOpen(true)}>Cadastrar agora</Button></PermissionGate>} /> : <ResponsiveTable items={result.data.items} columns={columns} getKey={(record) => record.id} caption={`Cadastros em ${config.title}`} />}{result.data && <Pagination page={page} totalPages={result.data.pagination.total_pages} totalItems={result.data.pagination.total} onPageChange={setPage} label={`Paginação de ${config.title}`} />}
    <Dialog open={open} onOpenChange={changeOpen} title={editorTitle} description="Preencha somente dados reais da operação." footer={editorFooter}>{editorFields}</Dialog>
  </div>;
}

function resourceValue(record: AdminRecord) {
  const money = record.preco_base ?? record.preco ?? record.acrescimo;
  if (money != null && money !== "") return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(money));
  if (record.tipo) return String(record.tipo).toLocaleLowerCase("pt-BR");
  if (record.codigo) return String(record.codigo);
  return "—";
}

function ResourceInput({ field, value, error, options, onChange }: { field: ResourceField; value: Values[string]; error?: string; options?: Array<{ value: string; label: string }>; onChange: (value: Values[string]) => void }) {
  const id = `resource-${field.name}`;
  if (field.type === "boolean") return <div className="field"><Checkbox id={id} checked={Boolean(value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} onChange={(event) => onChange(event.target.checked)}>{field.label}</Checkbox>{error && <p className="field__error" id={`${id}-error`} role="alert">{error}</p>}</div>;
  if (field.type === "textarea") return <Field label={field.label} htmlFor={id} required={field.required} hint={field.hint} error={error}><Textarea id={id} required={field.required} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} /></Field>;
  if (field.type === "select") return <Field label={field.label} htmlFor={id} required={field.required} hint={field.hint} error={error}><Select id={id} required={field.required} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)}><option value="">Selecione</option>{(options || field.options)?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</Select></Field>;
  return <Field label={field.label} htmlFor={id} required={field.required} hint={field.hint} error={error}><Input id={id} type={field.type === "number" ? "number" : field.type === "url" ? "url" : "text"} inputMode={field.type === "number" ? "numeric" : field.type === "money" ? "decimal" : undefined} required={field.required} value={String(value ?? "")} onChange={(event) => onChange(field.type === "number" ? Number(event.target.value) : event.target.value)} /></Field>;
}

async function listAssociationOptions(resource: string, params: { ativo?: boolean } = {}) {
  const first = await adminService.listResource(resource, { ...params, limit: 100 });
  const rest = await Promise.all(Array.from(
    { length: Math.max(0, first.pagination.total_pages - 1) },
    (_, index) => adminService.listResource(resource, { ...params, limit: 100, page: index + 2 }),
  ));
  return [...first.items, ...rest.flatMap((page) => page.items)];
}

function ProductAssociations({ product }: { product: AdminRecord }) {
  const [open, setOpen] = useState(false);
  const [breadChanges, setBreadChanges] = useState<Record<string, boolean>>({});
  const [extraChanges, setExtraChanges] = useState<Record<string, string | null>>({});
  const [formError, setFormError] = useState<FormErrorFeedback | null>(null);
  const { hasPermission } = useAuth();
  const canChooseBread = hasPermission("paes.listar");
  const { toast } = useToast();
  const client = useQueryClient();
  const linkKey = ["product-links", product.id];
  const links = useQuery({ queryKey: linkKey, queryFn: () => adminService.productLinks(product.id), enabled: open, staleTime: 0 });
  const breadList = useQuery({
    queryKey: queryKeys.resource("tipos-pao", { associationOptions: true }),
    queryFn: () => listAssociationOptions("tipos-pao"),
    enabled: open && canChooseBread,
  });
  const extraList = useQuery({
    queryKey: queryKeys.resource("adicionais", { associationOptions: true, ativo: true }),
    queryFn: () => listAssociationOptions("adicionais", { ativo: true }),
    enabled: open,
  });
  const currentBreads = new Map(links.data?.tipos_pao?.map(({ tipo_pao_id, ativo }) => [tipo_pao_id, { tipo_pao_id, ativo }]));
  const currentExtras = new Map(links.data?.adicionais.map(({ adicional_id, max_quantidade_por_item, ativo }) => [adicional_id, { adicional_id, max_quantidade_por_item, ativo }]));
  const save = useMutation({
    mutationFn: () => {
      const extras = new Map(currentExtras);
      for (const [id, max] of Object.entries(extraChanges)) {
        if (max === null) extras.delete(id);
        else extras.set(id, { adicional_id: id, max_quantidade_por_item: Number(max), ativo: true });
      }
      const adicionais = [...extras.values()];
      if (!canChooseBread) return adminService.replaceProductAdditionals(product.id, adicionais);

      const breads = new Map(currentBreads);
      for (const [id, active] of Object.entries(breadChanges)) {
        if (active) breads.set(id, { tipo_pao_id: id, ativo: true });
        else breads.delete(id);
      }
      return adminService.replaceProductLinks(product.id, { tipos_pao: [...breads.values()], adicionais });
    },
    onSuccess: async () => {
      toast({ tone: "success", title: "Opções do produto atualizadas" });
      setOpen(false);
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.menu }),
        client.invalidateQueries({ queryKey: queryKeys.product(product.id) }),
        client.invalidateQueries({ queryKey: linkKey }),
      ]);
    },
    onError: (error) => setFormError(toFormError(error, { fallback: "Não foi possível salvar os vínculos." })),
  });

  function handleOpenChange(next: boolean) {
    if (save.isPending) return;
    setOpen(next);
    if (!next) return;
    setFormError(null);
    setBreadChanges({});
    setExtraChanges({});
  }

  const loading = links.isFetching || extraList.isFetching || (canChooseBread && breadList.isFetching);
  const failed = links.isError || extraList.isError || (canChooseBread && (breadList.isError || Boolean(links.data && !Array.isArray(links.data.tipos_pao))));
  const ready = Boolean(links.data && extraList.data && (!canChooseBread || breadList.data));

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      trigger={<Button variant="secondary" size="sm"><Settings2 aria-hidden /> Opções</Button>}
      title={`${canChooseBread ? "Pães e adicionais" : "Adicionais"} de ${String(product.nome || "produto")}`}
      description="Salvar substitui os vínculos deste produto pelas opções selecionadas."
      footer={<>
        <Button variant="ghost" disabled={save.isPending} onClick={() => handleOpenChange(false)}>Cancelar</Button>
        <Button loading={save.isPending} disabled={loading || failed || !ready} onClick={() => save.mutate()}>Salvar vínculos</Button>
      </>}
    >
      <div className="stack">
        <FormErrorSummary error={formError} focusFirstField={false} />
        {failed ? (
          <ErrorState compact title="Vínculos indisponíveis" description="Feche e abra as opções para tentar carregar de novo." />
        ) : loading || !ready ? (
          <p className="muted" role="status">Carregando opções…</p>
        ) : <>
          {canChooseBread && <div>
            <h3>Pães permitidos</h3>
            <p className="muted">Somente pães ativos e com acréscimo válido aparecem para o cliente.</p>
            {breadList.data?.length === 0 && <p className="muted">Cadastre um tipo de pão na aba Pães.</p>}
            {breadList.data?.map((bread) => (
              <div key={bread.id}>
                <Checkbox
                  checked={breadChanges[bread.id] ?? currentBreads.get(bread.id)?.ativo ?? false}
                  disabled={save.isPending}
                  onChange={(event) => setBreadChanges({ ...breadChanges, [bread.id]: event.target.checked })}
                >
                  {String(bread.nome)}{bread.acrescimo == null ? " · Acréscimo pendente" : ` + ${formatCurrency(bread.acrescimo)}`}
                  {bread.ativo === false && " · Inativo"}
                </Checkbox>
              </div>
            ))}
          </div>}
          <div>
            <h3>Adicionais e limite por item</h3>
            {extraList.data?.length === 0 && <p className="muted">Nenhum adicional ativo cadastrado.</p>}
            {extraList.data?.map((extra) => {
              const change = extraChanges[extra.id];
              const existing = currentExtras.get(extra.id);
              const selected = change === undefined ? Boolean(existing?.ativo) : change !== null;
              const max = change ?? existing?.max_quantidade_por_item ?? 1;
              return <div className="association-row" key={extra.id}>
                <Checkbox
                  checked={selected}
                  disabled={save.isPending}
                  onChange={(event) => setExtraChanges({ ...extraChanges, [extra.id]: event.target.checked ? "1" : null })}
                >{String(extra.nome)}</Checkbox>
                {selected && <label>Máximo <Input
                  type="number"
                  min={1}
                  max={20}
                  value={max}
                  aria-label={`Máximo de ${String(extra.nome)} por item`}
                  disabled={save.isPending}
                  onChange={(event) => setExtraChanges({ ...extraChanges, [extra.id]: event.target.value })}
                /></label>}
              </div>;
            })}
          </div>
        </>}
      </div>
    </Dialog>
  );
}

export const resourceConfigs: Record<string, ResourceConfig> = {
  "tipos-pao": {
    resource: "tipos-pao",
    title: "Pães",
    eyebrow: "Montagem de lanches",
    description: "Controle tipos de pão e seus acréscimos.",
    listPermission: "paes.listar",
    managePermission: "paes.gerenciar",
    fields: [
      { name: "codigo", label: "Código", required: true, hint: "Maiúsculas e sublinhado. Ex.: FRANCES" },
      { name: "nome", label: "Nome", required: true },
      { name: "acrescimo", label: "Acréscimo", type: "money", hint: "Pão francês ativo exige valor maior que zero." },
      { name: "ordem_exibicao", label: "Ordem", type: "number" },
      { name: "ativo", label: "Pão ativo", type: "boolean" },
    ],
  },
  categorias: { resource: "categorias", title: "Categorias", eyebrow: "Organização do cardápio", description: "Agrupe itens para o cliente encontrar o que quer sem esforço.", listPermission: "categorias.listar", managePermission: "categorias.gerenciar", fields: [{ name: "nome", label: "Nome", required: true }, { name: "slug", label: "Slug", required: true, hint: "Minúsculas, números e hífen. Ex.: lanches-artesanais" }, { name: "descricao", label: "Descrição", type: "textarea" }, { name: "ordem_exibicao", label: "Ordem", type: "number" }, { name: "ativo", label: "Categoria ativa", type: "boolean" }] },
  produtos: { resource: "produtos", title: "Produtos", eyebrow: "Cardápio operacional", description: "Cadastre preços, disponibilidade e apresentação dos itens.", listPermission: "produtos.listar", managePermission: "produtos.gerenciar", guidance: "Informe um preço e selecione uma categoria ativa. Novos produtos são cadastrados ativos e disponíveis hoje.", fields: [{ name: "categoria_id", label: "Categoria", type: "select", source: "categories", required: true }, { name: "nome", label: "Nome", required: true }, { name: "descricao", label: "Descrição", type: "textarea" }, { name: "tipo", label: "Tipo do produto", type: "select", required: true, options: PRODUCT_TYPE_OPTIONS, hint: "Use Lanche para hambúrguer e Porção para batata frita." }, { name: "preco_base", label: "Preço base", type: "money", hint: "Decimal com ponto. Ex.: 18.50" }, { name: "imagem_url", label: "URL da imagem", type: "url" }, { name: "ordem_exibicao", label: "Ordem", type: "number" }, { name: "disponivel_hoje", label: "Disponível hoje", type: "boolean" }] },
  adicionais: { resource: "adicionais", title: "Adicionais", eyebrow: "Complementos", description: "Gerencie complementos, preços e disponibilidade do dia.", listPermission: "adicionais.listar", managePermission: "adicionais.gerenciar", fields: [{ name: "nome", label: "Nome", required: true }, { name: "descricao", label: "Descrição", type: "textarea" }, { name: "preco", label: "Preço", type: "money", required: true }, { name: "ordem_exibicao", label: "Ordem", type: "number" }, { name: "ativo", label: "Adicional ativo", type: "boolean" }, { name: "disponivel_hoje", label: "Disponível hoje", type: "boolean" }] },
  "metodos-pagamento": { resource: "metodos-pagamento", title: "Formas de pagamento", eyebrow: "Recebimento", description: "Mostre ao cliente somente as formas que a loja aceita.", listPermission: "metodos_pagamento.listar", managePermission: "metodos_pagamento.gerenciar", fields: [{ name: "codigo", label: "Código", required: true, hint: "Maiúsculas e sublinhado. Ex.: PIX" }, { name: "nome", label: "Nome", required: true }, { name: "ordem_exibicao", label: "Ordem", type: "number" }, { name: "ativo", label: "Forma ativa", type: "boolean" }] },
};

