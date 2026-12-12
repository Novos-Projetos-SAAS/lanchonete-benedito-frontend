import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { PermissionPicker } from "./permission-picker";

const permissions = [
  { id: "1", nome: "mesas.listar", descricao: "Consultar mesas" },
  { id: "2", nome: "comandas.producao", descricao: "Atualizar preparo" },
];

function Editor() {
  const [selected, setSelected] = useState(["mesas.listar"]);
  return <PermissionPicker permissions={permissions} selected={selected} disabled={false}
    onChange={(code, checked) => setSelected((current) => checked ? [...current, code] : current.filter((item) => item !== code))} />;
}

it("agrupa por área e mantém as marcações enquanto a busca esconde outros grupos", async () => {
  const user = userEvent.setup();
  render(<Editor />);
  expect(screen.getByRole("group", { name: "Mesas" })).toBeVisible();
  expect(screen.getByRole("group", { name: "Cozinha" })).toBeVisible();
  const search = screen.getByRole("searchbox", { name: "Buscar permissão" });
  await user.type(search, "produção");
  expect(screen.queryByRole("group", { name: "Mesas" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("checkbox", { name: /Atualizar preparo/ }));
  expect(screen.getByRole("status")).toHaveTextContent("2 permissões marcadas");
  await user.clear(search);
  expect(screen.getByRole("checkbox", { name: /Consultar mesas/ })).toBeChecked();
});
