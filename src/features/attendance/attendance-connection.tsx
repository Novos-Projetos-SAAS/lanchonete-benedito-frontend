"use client";

import styles from "./attendance-styles";

export function AttendanceConnection({ connected }: { connected: boolean }) {
  return <p className={styles.connection} data-connected={connected} role="status">{connected ? "Sincronização em tempo real ativa" : "Atualização periódica ativa · reconectando ao tempo real"}</p>;
}
